const crypto = require("node:crypto");
const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const rateLimit = require("express-rate-limit");
const { z } = require("zod");
const config = require("../config");
const { autenticar, autorizar } = require("../middlewares/geral");
const { naoAutenticado, conflito, naoEncontrado } = require("../erros");
const { PERFIS, STATUS } = require("../constantes");
const { buscarPorCep, buscarPorCoordenadas } = require('../servicos/geocodificacao');

const loginSchema = z.object({ email: z.string().email(), senha: z.string().min(1) });
const respostaSchema = z.object({ aceite: z.boolean(), motivo: z.string().max(300).optional() });
const statusSchema = z.object({
  status: z.enum([STATUS.EM_DESLOCAMENTO, STATUS.FINALIZADA, STATUS.CANCELADA]),
});
const idSchema = z.coerce.number().int().positive();
const notificarSchema = z.object({ unidadeId: z.number().int().positive().optional() }).strict();

const UFS = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"];
const texto = (min, max) =>
  z.string().trim().min(min).max(max).regex(/^[^<>\u0000-\u001f]*$/, "contém caracteres inválidos");
const cepSchema = z
  .string()
  .trim()
  .regex(/^\d{5}-?\d{3}$/, "CEP deve ter 8 dígitos")
  .transform((c) => c.replace("-", ""));

const campos = {
  tipo: texto(3, 60),
  cep: cepSchema,
  rua: texto(2, 120),
  numero: texto(1, 10),
  bairro: texto(2, 80),
  cidade: texto(2, 80),
  estado: z.string().trim().toUpperCase().pipe(z.enum(UFS)),
  descricao: texto(0, 500).optional(),
  // Coordenadas do GPS do aparelho (opcionais; o endereço continua obrigatório).
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
};
const unidadeSchema = z
  .object({
    nome: texto(2, 80),
    tipo: texto(2, 80),
    base: texto(2, 80),
    status: z.enum(["disponivel", "em_deslocamento", "indisponivel"]).optional(),
    // Posição da base (opcional): usada para ranquear o despacho por proximidade.
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
  })
  .strict();
const unidadePatchSchema = unidadeSchema.partial().refine((dados) => Object.keys(dados).length > 0, "Informe ao menos um campo");
const ocorrenciaUsuarioSchema = z.object(campos).strict();
const ocorrenciaCentralSchema = z
  .object({ ...campos, unidadesCandidatas: z.array(z.number().int().positive()).max(20).optional() })
  .strict();

const coordenadasSchema = z.object({
  lat: z.string().min(1).pipe(z.coerce.number().min(-90).max(90)),
  lng: z.string().min(1).pipe(z.coerce.number().min(-180).max(180)),
});

const cadastroSchema = z
  .object({
    nome: texto(2, 80),
    email: z.string().trim().toLowerCase().email().max(120),
    senha: z
      .string()
      .min(8, "mínimo 8 caracteres")
      .max(72)
      .regex(/[A-Za-z]/, "precisa ter ao menos uma letra")
      .regex(/\d/, "precisa ter ao menos um número"),
  })
  .strict();

const rota = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

function criarRotas({ repo, servico, loginMax = config.loginRateMax, cadastroMax = config.cadastroRateMax, ocorrenciaMax = config.ocorrenciaRateMax }) {
  const r = express.Router();

  const criarLimitador = (limit, mensagem, opcoes = {}) =>
    rateLimit({
      windowMs: 60_000,
      limit,
      standardHeaders: true,
      legacyHeaders: false,
      handler: (req, res) =>
        res.status(429).json({ erro: { codigo: "MUITAS_TENTATIVAS", mensagem, requestId: req.id } }),
      ...opcoes,
    });

  const limitadorLogin = criarLimitador(loginMax, "Muitas tentativas de login. Aguarde um minuto.");
  const limitadorCadastro = criarLimitador(cadastroMax, "Muitos cadastros deste endereço. Aguarde um minuto.");
  const limitadorOcorrencia = criarLimitador(ocorrenciaMax, "Muitas solicitações em pouco tempo. Aguarde um minuto.", {
    keyGenerator: (req) => `u${req.usuario.id}`,
  });

  function sessao(usuario) {
    const token = jwt.sign({ perfil: usuario.perfil, unidadeId: usuario.unidadeId }, config.jwtSecret, {
      subject: String(usuario.id),
      expiresIn: config.jwtExpiraEm,
    });
    return {
      token,
      usuario: { id: usuario.id, nome: usuario.nome, perfil: usuario.perfil, unidadeId: usuario.unidadeId },
    };
  }

  r.post(
    "/auth/login",
    limitadorLogin,
    rota(async (req, res) => {
      const { email, senha } = loginSchema.parse(req.body);
      const usuario = await repo.buscarUsuarioPorEmail(email);
      if (!usuario || !(await bcrypt.compare(senha, usuario.senhaHash))) {
        throw naoAutenticado("E-mail ou senha incorretos");
      }
      res.json(sessao(usuario));
    })
  );

  // Pedido de ajuda sem cadastro: quem está numa emergência não deve precisar
  // criar conta nem lembrar senha. Cria um cidadão anônimo (perfil "usuario")
  // e devolve um token para ele abrir e acompanhar o próprio chamado.
  r.post(
    "/auth/visitante",
    limitadorCadastro,
    rota(async (req, res) => {
      const usuario = await repo.criarUsuario({
        nome: "Visitante",
        email: `visitante-${crypto.randomUUID()}@visitante.geosocorro.local`,
        perfil: PERFIS.USUARIO,
        // Senha aleatória descartada: a conta não pode ser usada no /auth/login.
        senhaHash: await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10),
      });
      res.status(201).json(sessao(usuario));
    })
  );

  r.post(
    "/auth/cadastro",
    limitadorCadastro,
    rota(async (req, res) => {
      const { nome, email, senha } = cadastroSchema.parse(req.body);
      const usuario = await repo.criarUsuario({
        nome,
        email,
        perfil: PERFIS.USUARIO,
        senhaHash: await bcrypt.hash(senha, 10),
      });
      if (!usuario) throw conflito("EMAIL_JA_CADASTRADO", "Este e-mail já está cadastrado");
      res.status(201).json({ usuario: { id: usuario.id, nome: usuario.nome, perfil: usuario.perfil } });
    })
  );

  // Consulta pública: o aplicativo preenche o endereço antes do login/abertura
  // da ocorrência. A rota precisa ficar antes do middleware de autenticação.
  // Limite por IP para não esgotar ViaCEP/Nominatim.
  const limitadorCep = criarLimitador(30, "Muitas consultas de CEP. Aguarde um minuto.");
  r.get(
    "/cep/:cep",
    limitadorCep,
    rota(async (req, res) => {
      res.json(await buscarPorCep(req.params.cep));
    })
  );

  // Geocodificação reversa (GPS -> endereço). Pública, como /cep, pelo mesmo motivo.
  r.get(
    "/geocodificar/reversa",
    limitadorCep,
    rota(async (req, res) => {
      const { lat, lng } = coordenadasSchema.parse(req.query);
      res.json(await buscarPorCoordenadas(lat, lng));
    })
  );

  r.use(autenticar);

  r.use((req, res, next) => {
    req.usuario.id = Number(req.usuario.id);
    next();
  });

  r.post(
    "/ocorrencias",
    autorizar(PERFIS.USUARIO, PERFIS.CENTRAL, PERFIS.ADMIN),
    limitadorOcorrencia,
    rota(async (req, res) => {
      const schema = req.usuario.perfil === PERFIS.USUARIO ? ocorrenciaUsuarioSchema : ocorrenciaCentralSchema;
      res.status(201).json({ ocorrencia: await servico.criar(req.usuario, schema.parse(req.body)) });
    })
  );

  r.get(
    "/unidades",
    autorizar(PERFIS.CENTRAL, PERFIS.ADMIN, PERFIS.SOCORRISTA),
    rota(async (req, res) => {
      res.json({ unidades: await repo.listarUnidades() });
    })
  );

  r.post(
    "/unidades",
    autorizar(PERFIS.CENTRAL, PERFIS.ADMIN),
    rota(async (req, res) => {
      res.status(201).json({ unidade: await repo.criarUnidade({ status: "disponivel", ...unidadeSchema.parse(req.body) }) });
    })
  );

  r.patch(
    "/unidades/:id",
    autorizar(PERFIS.CENTRAL, PERFIS.ADMIN),
    rota(async (req, res) => {
      const unidade = await repo.atualizarUnidade(idSchema.parse(req.params.id), unidadePatchSchema.parse(req.body));
      if (!unidade) throw naoEncontrado("Unidade não encontrada");
      res.json({ unidade });
    })
  );

  r.delete(
    "/unidades/:id",
    autorizar(PERFIS.CENTRAL, PERFIS.ADMIN),
    rota(async (req, res) => {
      const removida = await repo.removerUnidade(idSchema.parse(req.params.id));
      if (!removida) throw naoEncontrado("Unidade não encontrada");
      res.status(204).end();
    })
  );

  r.get(
    "/ocorrencias",
    rota(async (req, res) => {
      res.json({ ocorrencias: await servico.listar(req.usuario) });
    })
  );

  r.get(
    "/ocorrencias/:id",
    rota(async (req, res) => {
      const id = idSchema.parse(req.params.id);
      res.json({ ocorrencia: await servico.detalhar(id, req.usuario) });
    })
  );

  // Marca o momento em que a Central iniciou a triagem, sem alterar o status
  // operacional da ocorrência. Esse evento alimenta a linha do tempo do cidadão.
  r.post(
    "/ocorrencias/:id/analise",
    autorizar(PERFIS.CENTRAL, PERFIS.ADMIN),
    rota(async (req, res) => {
      const id = idSchema.parse(req.params.id);
      await servico.detalhar(id, req.usuario);
      await repo.registrarEvento(id, {
        usuarioId: req.usuario.id,
        acao: "analise_iniciada",
        motivo: "Central iniciou a análise da solicitação",
      });
      res.json({ ocorrencia: await servico.detalhar(id, req.usuario) });
    })
  );

  r.post(
    "/ocorrencias/:id/notificar",
    autorizar(PERFIS.CENTRAL, PERFIS.ADMIN),
    rota(async (req, res) => {
      const id = idSchema.parse(req.params.id);
      const { unidadeId } = notificarSchema.parse(req.body ?? {});
      res.json(await servico.notificar(id, req.usuario, { unidadeId }));
    })
  );

  r.post(
    "/ocorrencias/:id/resposta",
    autorizar(PERFIS.SOCORRISTA),
    rota(async (req, res) => {
      const id = idSchema.parse(req.params.id);
      res.json(await servico.responder(id, req.usuario, respostaSchema.parse(req.body)));
    })
  );

  r.patch(
    "/ocorrencias/:id/status",
    autorizar(PERFIS.SOCORRISTA, PERFIS.CENTRAL, PERFIS.ADMIN),
    rota(async (req, res) => {
      const id = idSchema.parse(req.params.id);
      const { status } = statusSchema.parse(req.body);
      res.json({ ocorrencia: await servico.atualizarStatus(id, req.usuario, status) });
    })
  );

  r.get(
    "/ocorrencias/:id/historico",
    rota(async (req, res) => {
      const id = idSchema.parse(req.params.id);
      res.json({ historico: await servico.historico(id, req.usuario) });
    })
  );

  r.get(
    "/notificacoes",
    rota(async (req, res) => {
      res.json({ notificacoes: await repo.listarNotificacoes(req.usuario.id) });
    })
  );
  return r;
}

module.exports = { criarRotas };