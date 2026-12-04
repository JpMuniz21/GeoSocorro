process.env.NODE_ENV = "test";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { createApp } = require("../src/app");
const { createRepo } = require("../src/repositorios/memoria");
const { calcularHaversine, ranquearUnidadesPorProximidade, candidatasPorProximidade } = require("../src/servicos/despacho");

const auth = (t) => ({ Authorization: `Bearer ${t}` });
// Pedido feito do app com GPS em Messejana (perto da Base Sul / Unidade 2).
const pedidoMessejana = {
  tipo: "Emergência Clínica",
  cep: "60840-000",
  rua: "Rua Exemplo",
  numero: "100",
  bairro: "Messejana",
  cidade: "Fortaleza",
  estado: "CE",
  latitude: -3.83,
  longitude: -38.49,
};

async function setup() {
  const repo = createRepo();
  const app = createApp({ repo, loginMax: 1000, cadastroMax: 1000, ocorrenciaMax: 1000 });
  const login = async (email, senha) => (await request(app).post("/auth/login").send({ email, senha })).body.token;
  return {
    app,
    central: await login("central@geosocorro.local", "central123"),
    usuario: await login("usuario@geosocorro.local", "usuario123"),
    s2: await login("socorrista2@geosocorro.local", "socorro123"),
  };
}

test("Haversine calcula a distância em km", () => {
  assert.equal(calcularHaversine(-3.7275, -38.527, -3.7275, -38.527), 0);
  const centroMessejana = calcularHaversine(-3.7275, -38.527, -3.8338, -38.4919);
  assert.ok(centroMessejana > 11 && centroMessejana < 14, `esperado ~12 km, veio ${centroMessejana}`);
});

test("ranking ordena por distância e deixa unidades sem coordenadas no fim", () => {
  const unidades = [
    { id: 1, latitude: -3.6955, longitude: -38.5856 },
    { id: 9 },
    { id: 2, latitude: -3.8338, longitude: -38.4919 },
  ];
  const r = ranquearUnidadesPorProximidade({ latitude: -3.83, longitude: -38.49 }, unidades);
  assert.deepEqual(r.map((u) => u.id), [2, 1, 9]);
  assert.equal(r[2].distanciaKm, null);
  // ocorrência sem coordenadas: nenhuma distância, sem fila automática
  assert.ok(ranquearUnidadesPorProximidade({}, unidades).every((u) => u.distanciaKm === null));
  assert.deepEqual(candidatasPorProximidade({}, unidades), []);
});

test("central recebe as unidades ordenadas por distância; o cidadão não", async () => {
  const { app, usuario, central } = await setup();
  const criada = await request(app).post("/ocorrencias").set(auth(usuario)).send(pedidoMessejana);
  assert.equal(criada.status, 201);
  assert.equal(criada.body.ocorrencia.unidadesPorDistancia, undefined);

  const lista = (await request(app).get("/ocorrencias").set(auth(central))).body.ocorrencias;
  const o = lista.find((x) => x.id === criada.body.ocorrencia.id);
  assert.deepEqual(o.unidadesPorDistancia.map((u) => u.id), [2, 3, 1]);
  assert.ok(o.unidadesPorDistancia[0].distanciaKm < 2);
});

test("despacho automático vai para a mais próxima e, na recusa, para a seguinte", async () => {
  const { app, usuario, central, s2 } = await setup();
  const o = (await request(app).post("/ocorrencias").set(auth(usuario)).send(pedidoMessejana)).body.ocorrencia;

  const notif = await request(app).post(`/ocorrencias/${o.id}/notificar`).set(auth(central));
  assert.equal(notif.status, 200);
  assert.equal(notif.body.ocorrencia.unidadeAtualId, 2);

  const rec = await request(app).post(`/ocorrencias/${o.id}/resposta`).set(auth(s2)).send({ aceite: false, motivo: "em outro atendimento" });
  assert.equal(rec.status, 200);
  assert.equal(rec.body.ocorrencia.unidadeAtualId, 3); // Centro é a próxima mais perto de Messejana
});

test("unidade indisponível fica fora da fila automática", async () => {
  const { app, usuario, central } = await setup();
  await request(app).patch("/unidades/2").set(auth(central)).send({ status: "indisponivel" });
  const o = (await request(app).post("/ocorrencias").set(auth(usuario)).send(pedidoMessejana)).body.ocorrencia;
  const notif = await request(app).post(`/ocorrencias/${o.id}/notificar`).set(auth(central));
  assert.equal(notif.body.ocorrencia.unidadeAtualId, 3);
});

test("unidade aceita coordenadas da base e valida os limites", async () => {
  const { app, central } = await setup();
  const ok = await request(app)
    .post("/unidades")
    .set(auth(central))
    .send({ nome: "USA-04", tipo: "Suporte Avançado", base: "Base Leste", latitude: -3.75, longitude: -38.46 });
  assert.equal(ok.status, 201);
  assert.equal(ok.body.unidade.latitude, -3.75);

  const ruim = await request(app)
    .post("/unidades")
    .set(auth(central))
    .send({ nome: "USA-05", tipo: "Suporte Avançado", base: "Base X", latitude: 123, longitude: -38.46 });
  assert.equal(ruim.status, 400);
});

test("viatura fica ocupada ao aceitar e volta a ficar disponível ao finalizar", async () => {
  const { app, usuario, central, s2 } = await setup();
  const statusDa = async (id) => (await request(app).get("/unidades").set(auth(central))).body.unidades.find((u) => u.id === id).status;
  const o = (await request(app).post("/ocorrencias").set(auth(usuario)).send(pedidoMessejana)).body.ocorrencia;

  await request(app).post(`/ocorrencias/${o.id}/notificar`).set(auth(central));
  await request(app).post(`/ocorrencias/${o.id}/resposta`).set(auth(s2)).send({ aceite: true });
  assert.equal(await statusDa(2), "em_deslocamento");

  // enquanto atende, a fila automática de outro chamado pula a Unidade 2
  const outra = (await request(app).post("/ocorrencias").set(auth(usuario)).send(pedidoMessejana)).body.ocorrencia;
  const notif = await request(app).post(`/ocorrencias/${outra.id}/notificar`).set(auth(central));
  assert.equal(notif.body.ocorrencia.unidadeAtualId, 3);

  await request(app).patch(`/ocorrencias/${o.id}/status`).set(auth(s2)).send({ status: "em_deslocamento" });
  const fim = await request(app).patch(`/ocorrencias/${o.id}/status`).set(auth(s2)).send({ status: "finalizada" });
  assert.equal(fim.status, 200);
  assert.equal(await statusDa(2), "disponivel");
});

test("central pode finalizar um atendimento em deslocamento (reserva da equipe)", async () => {
  const { app, usuario, central, s2 } = await setup();
  const o = (await request(app).post("/ocorrencias").set(auth(usuario)).send(pedidoMessejana)).body.ocorrencia;
  await request(app).post(`/ocorrencias/${o.id}/notificar`).set(auth(central));
  await request(app).post(`/ocorrencias/${o.id}/resposta`).set(auth(s2)).send({ aceite: true });
  await request(app).patch(`/ocorrencias/${o.id}/status`).set(auth(central)).send({ status: "em_deslocamento" });
  const fim = await request(app).patch(`/ocorrencias/${o.id}/status`).set(auth(central)).send({ status: "finalizada" });
  assert.equal(fim.status, 200);
  assert.equal(fim.body.ocorrencia.status, "finalizada");
});

test("unidade marcada indisponível pela central não é liberada ao finalizar", async () => {
  const { app, usuario, central, s2 } = await setup();
  const o = (await request(app).post("/ocorrencias").set(auth(usuario)).send(pedidoMessejana)).body.ocorrencia;
  await request(app).post(`/ocorrencias/${o.id}/notificar`).set(auth(central));
  await request(app).post(`/ocorrencias/${o.id}/resposta`).set(auth(s2)).send({ aceite: true });
  await request(app).patch("/unidades/2").set(auth(central)).send({ status: "indisponivel" });
  await request(app).patch(`/ocorrencias/${o.id}/status`).set(auth(s2)).send({ status: "em_deslocamento" });
  await request(app).patch(`/ocorrencias/${o.id}/status`).set(auth(s2)).send({ status: "finalizada" });
  const u2 = (await request(app).get("/unidades").set(auth(central))).body.unidades.find((u) => u.id === 2);
  assert.equal(u2.status, "indisponivel");
});
