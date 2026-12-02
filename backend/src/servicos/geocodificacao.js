const { chamarExterno, CircuitBreaker } = require('./chamarExterno');
const config = require('../config');
const { AppError } = require('../erros');

const aguardar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Um circuit breaker por provedor externo.
const breakerViaCep = new CircuitBreaker({ falhas: config.externo.breakerFalhas, resetMs: config.externo.breakerResetMs });
const breakerNominatim = new CircuitBreaker({ falhas: config.externo.breakerFalhas, resetMs: config.externo.breakerResetMs });

async function buscarPorCep(cep, { fetchImpl, esperaMs = 1000 } = {}) {
  const cepLimpo = String(cep).replace(/\D/g, '');
  if (cepLimpo.length !== 8) {
    throw new AppError(400, 'CEP_INVALIDO', 'CEP inválido. Deve conter exatamente 8 dígitos.');
  }

  // chamarExterno devolve { status, corpo }; erros de rede/timeout viram AppError 502/503/504.
  const { corpo: dadosCep } = await chamarExterno(`https://viacep.com.br/ws/${cepLimpo}/json/`, {
    breaker: breakerViaCep,
    timeoutMs: config.externo.timeoutMs,
    nome: 'ViaCEP',
    fetchImpl,
  });
  if (dadosCep.erro) {
    throw new AppError(404, 'CEP_NAO_ENCONTRADO', 'CEP não encontrado na base de dados.');
  }

  // Coordenadas são um bônus: se a geocodificação falhar, o endereço ainda é devolvido.
  let lat = null;
  let lng = null;
  try {
    const query = `${dadosCep.logradouro}, ${dadosCep.bairro}, ${dadosCep.localidade} - ${dadosCep.uf}, Brasil`;
    const urlNominatim = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`;
    await aguardar(esperaMs); // política de uso do Nominatim
    const { corpo: geo } = await chamarExterno(urlNominatim, {
      breaker: breakerNominatim,
      timeoutMs: config.externo.timeoutMs,
      nome: 'Nominatim',
      headers: { 'User-Agent': 'geoSocorro-App/1.0' },
      fetchImpl,
    });
    if (Array.isArray(geo) && geo.length > 0) {
      lat = parseFloat(geo[0].lat);
      lng = parseFloat(geo[0].lon);
    }
  } catch {
    // mantém lat/lng nulos
  }

  return {
    cep: dadosCep.cep,
    logradouro: dadosCep.logradouro,
    bairro: dadosCep.bairro,
    cidade: dadosCep.localidade,
    uf: dadosCep.uf,
    lat,
    lng,
  };
}

module.exports = { buscarPorCep };