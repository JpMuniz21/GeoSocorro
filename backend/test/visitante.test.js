process.env.NODE_ENV = "test";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { createApp } = require("../src/app");
const { createRepo } = require("../src/repositorios/memoria");

const auth = (t) => ({ Authorization: `Bearer ${t}` });
const pedido = {
  tipo: "Emergência Clínica",
  cep: "60840-000",
  rua: "Rua Exemplo",
  numero: "100",
  bairro: "Messejana",
  cidade: "Fortaleza",
  estado: "CE",
};

test("visitante pede ajuda sem cadastro e acompanha só o próprio chamado", async () => {
  const app = createApp({ repo: createRepo(), cadastroMax: 1000, ocorrenciaMax: 1000 });

  const r = await request(app).post("/auth/visitante");
  assert.equal(r.status, 201);
  assert.equal(r.body.usuario.perfil, "usuario");
  assert.ok(r.body.token);

  const criada = await request(app).post("/ocorrencias").set(auth(r.body.token)).send(pedido);
  assert.equal(criada.status, 201);
  const id = criada.body.ocorrencia.id;
  assert.equal((await request(app).get(`/ocorrencias/${id}`).set(auth(r.body.token))).status, 200);
  assert.equal((await request(app).get(`/ocorrencias/${id}/historico`).set(auth(r.body.token))).status, 200);

  // Outro visitante é outra pessoa: não enxerga o chamado do primeiro.
  const outro = (await request(app).post("/auth/visitante")).body.token;
  assert.equal((await request(app).get(`/ocorrencias/${id}`).set(auth(outro))).status, 404);

  // Visitante não tem acesso a nada da operação.
  assert.equal((await request(app).get("/unidades").set(auth(r.body.token))).status, 403);
});

test("sessão de visitante tem limite por minuto", async () => {
  const app = createApp({ repo: createRepo(), cadastroMax: 2 });
  assert.equal((await request(app).post("/auth/visitante")).status, 201);
  assert.equal((await request(app).post("/auth/visitante")).status, 201);
  assert.equal((await request(app).post("/auth/visitante")).status, 429);
});
