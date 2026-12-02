process.env.NODE_ENV = "test";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { createApp } = require("../src/app");
const { buscarPorCep } = require("../src/servicos/geocodificacao");

const viacep = { cep: "60110-000", logradouro: "Rua X", bairro: "Centro", localidade: "Fortaleza", uf: "CE" };
const resp = (corpo, status = 200) => ({ status, json: async () => corpo });
const opcoes = (fetchImpl) => ({ fetchImpl, esperaMs: 0 });

test("CEP válido devolve endereço e coordenadas", async () => {
  const fake = async (url) => (url.includes("viacep") ? resp(viacep) : resp([{ lat: "-3.7", lon: "-38.5" }]));
  const r = await buscarPorCep("60110-000", opcoes(fake));
  assert.deepEqual(r, { cep: "60110-000", logradouro: "Rua X", bairro: "Centro", cidade: "Fortaleza", uf: "CE", lat: -3.7, lng: -38.5 });
});

test("CEP com formato inválido retorna 400 sem chamar serviço externo", async () => {
  let chamadas = 0;
  await assert.rejects(buscarPorCep("6011a-00", opcoes(async () => { chamadas++; return resp({}); })), (e) => e.status === 400);
  assert.equal(chamadas, 0);
});

test("CEP inexistente retorna 404", async () => {
  await assert.rejects(buscarPorCep("99999-999", opcoes(async () => resp({ erro: true }))), (e) => e.status === 404 && e.codigo === "CEP_NAO_ENCONTRADO");
});

test("ViaCEP indisponível retorna 502", async () => {
  await assert.rejects(buscarPorCep("60110000", opcoes(async () => { throw new Error("ECONNRESET"); })), (e) => e.status === 502);
});

test("geocodificação fora do ar não impede devolver o endereço", async () => {
  const fake = async (url) => { if (url.includes("viacep")) return resp(viacep); throw new Error("fora"); };
  const r = await buscarPorCep("60110000", opcoes(fake));
  assert.equal(r.logradouro, "Rua X");
  assert.equal(r.lat, null);
});

test("GET /cep/:cep usa o formato de erro padrão (400)", async () => {
  const r = await request(createApp()).get("/cep/123");
  assert.equal(r.status, 400);
  assert.equal(r.body.erro.codigo, "CEP_INVALIDO");
  assert.ok(r.body.erro.requestId);
});
