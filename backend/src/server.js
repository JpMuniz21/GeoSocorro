const config = require("./config");
const logger = require("./logger");
const { createRepo } = require("./repositorios/memoria");
const { createApp } = require("./app");
const { candidatasPorProximidade } = require("./servicos/despacho");

async function iniciar() {
  const repo = createRepo();

  if (config.seedDemo) {
    // Ocorrência fictícia, só para a demonstração (sem dados reais).
    const demo = {
      tipo: "EMERGENCIA MEDICA",
      descricao: "Ocorrência de demonstração",
      cep: "60150160",
      rua: "Avenida Santos Dumont",
      numero: "1500",
      bairro: "Aldeota",
      cidade: "Fortaleza",
      estado: "CE",
      latitude: -3.7372,
      longitude: -38.5003,
    };
    await repo.criarOcorrencia({ ...demo, unidadesCandidatas: candidatasPorProximidade(demo, await repo.listarUnidades()) });
    logger.info("Ocorrência de demonstração criada (id 1)");
  }

  createApp({ repo }).listen(config.porta, () => {
    logger.info(`Servidor rodando na porta ${config.porta}`);
  });
}

iniciar();
