const { chamarExterno, CircuitBreaker } = require('./chamarExterno');
const config = require('../config');
const { AppError } = require('../erros');

const aguardar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const breakerViaCep = new CircuitBreaker({ falhas: config.externo.breakerFalhas, resetMs: config.externo.breakerResetMs });
const breakerNominatim = new CircuitBreaker({ falhas: config.externo.breakerFalhas, resetMs: config.externo.breakerResetMs });

async function buscarPorCep(cep, { fetchImpl, esperaMs = 1000 } = {}) {
  const cepLimpo = String(cep).replace(/\D/g, '');
  if (cepLimpo.length !== 8) {
    throw new AppError(400, 'CEP_INVALIDO', 'CEP inválido. Deve conter exatamente 8 dígitos.');
  }

  const { corpo: dadosCep } = await chamarExterno(`https://viacep.com.br/ws/${cepLimpo}/json/`, {
    breaker: breakerViaCep,
    timeoutMs: config.externo.timeoutMs,
    nome: 'ViaCEP',
    fetchImpl,
  });
  if (dadosCep.erro) {
    throw new AppError(404, 'CEP_NAO_ENCONTRADO', 'CEP não encontrado na base de dados.');
  }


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

async function buscarPorCoordenadas(lat, lng, { fetchImpl } = {}) {
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
    throw new AppError(400, 'COORDENADAS_INVALIDAS', 'Coordenadas inválidas.');
  }

  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&accept-language=pt-BR&zoom=18&lat=${latitude}&lon=${longitude}`;
  const { corpo } = await chamarExterno(url, {
    breaker: breakerNominatim,
    timeoutMs: config.externo.timeoutMs,
    nome: 'Nominatim',
    headers: { 'User-Agent': 'geoSocorro-App/1.0' },
    fetchImpl,
  });

  const a = corpo && corpo.address;
  if (!a || corpo.error) {
    throw new AppError(404, 'ENDERECO_NAO_ENCONTRADO', 'Não foi possível identificar um endereço para esta localização.');
  }
  if (a.country_code && a.country_code.toLowerCase() !== 'br') {
    throw new AppError(404, 'FORA_DO_BRASIL', 'A localização está fora do Brasil.');
  }

  const uf = typeof a['ISO3166-2-lvl4'] === 'string' ? a['ISO3166-2-lvl4'].split('-')[1] || '' : '';

  return {
    cep: a.postcode || '',
    logradouro: a.road || a.pedestrian || a.residential || a.footway || '',
    numero: a.house_number || '',
    bairro: a.suburb || a.neighbourhood || a.city_district || a.quarter || '',
    cidade: a.city || a.town || a.village || a.municipality || '',
    uf,
    lat: latitude,
    lng: longitude,
  };
}

module.exports = { buscarPorCep, buscarPorCoordenadas };