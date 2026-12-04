process.env.NODE_ENV = "test";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const { createApp } = require("../src/app");
const { buscarPorCep, buscarPorCoordenadas } = require("../src/servicos/geocodificacao");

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

const reversa = {
  address: { road: "Rua X", house_number: "100", suburb: "Centro", city: "Fortaleza", "ISO3166-2-lvl4": "BR-CE", postcode: "60110-000", country_code: "br" },
};

test("coordenadas válidas devolvem endereço no mesmo formato do CEP", async () => {
  const r = await buscarPorCoordenadas(-3.73, -38.52, { fetchImpl: async () => resp(reversa) });
  assert.deepEqual(r, { cep: "60110-000", logradouro: "Rua X", numero: "100", bairro: "Centro", cidade: "Fortaleza", uf: "CE", lat: -3.73, lng: -38.52 });
});

test("coordenadas fora do intervalo retornam 400 sem chamar serviço externo", async () => {
  let chamadas = 0;
  await assert.rejects(buscarPorCoordenadas(95, 0, { fetchImpl: async () => { chamadas++; return resp({}); } }), (e) => e.status === 400 && e.codigo === "COORDENADAS_INVALIDAS");
  assert.equal(chamadas, 0);
});

test("coordenadas sem endereço retornam 404", async () => {
  await assert.rejects(buscarPorCoordenadas(0, 0, { fetchImpl: async () => resp({ error: "Unable to geocode" }) }), (e) => e.status === 404 && e.codigo === "ENDERECO_NAO_ENCONTRADO");
});

test("coordenadas fora do Brasil retornam 404", async () => {
  const fora = { address: { road: "Main St", country_code: "us" } };
  await assert.rejects(buscarPorCoordenadas(40.7, -74, { fetchImpl: async () => resp(fora) }), (e) => e.codigo === "FORA_DO_BRASIL");
});

test("GET /geocodificar/reversa valida os parâmetros (400)", async () => {
  const r = await request(createApp()).get("/geocodificar/reversa?lat=abc&lng=-38");
  assert.equal(r.status, 400);
  assert.equal(r.body.erro.codigo, "VALIDACAO");
  const faltando = await request(createApp()).get("/geocodificar/reversa");
  assert.equal(faltando.status, 400);
});