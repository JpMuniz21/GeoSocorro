import { Platform } from 'react-native';

const API_URL = process.env.EXPO_PUBLIC_API_URL || (Platform.OS === 'android' ? 'http://10.0.2.2:3000' : 'http://localhost:3000');

function formatCep(value) {
  const digits = value.replace(/\D/g, '').slice(0, 8);
  return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, options);
  } catch {
    throw new Error('Não foi possível conectar à API. Verifique se o backend está em execução.');
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.erro?.mensagem || 'Não foi possível concluir a solicitação.');
  return data;
}

export const geoSocorroApi = {
  formatCep,

  async lookupCep(cep) {
    const digits = cep.replace(/\D/g, '');
    if (digits.length !== 8) throw new Error('Digite um CEP válido com 8 dígitos.');

    const data = await request(`/cep/${digits}`);
    return {
      cep: formatCep(data.cep || digits),
      rua: data.rua || data.logradouro || '',
      bairro: data.bairro || '',
      cidade: data.cidade || data.localidade || '',
      estado: data.estado || data.uf || '',
      latitude: data.lat ?? null,
      longitude: data.lng ?? null,
    };
  },

  // GPS -> endereço. Mesmo formato do lookupCep, mais o número quando o mapa souber.
  async reverseGeocode(latitude, longitude) {
    const data = await request(`/geocodificar/reversa?lat=${encodeURIComponent(latitude)}&lng=${encodeURIComponent(longitude)}`);
    return {
      cep: data.cep ? formatCep(data.cep) : '',
      rua: data.logradouro || '',
      numero: data.numero || '',
      bairro: data.bairro || '',
      cidade: data.cidade || '',
      estado: data.uf || '',
      latitude: data.lat ?? latitude,
      longitude: data.lng ?? longitude,
    };
  },

  async register({ nome, email, senha }) {
    return request('/auth/cadastro', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nome, email, senha }),
    });
  },

  async login({ email, senha }) {
    return request('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, senha }),
    });
  },

  async createOccurrence(payload, token) {
    return request('/ocorrencias', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
  },

  async getOccurrence(id, token) {
    const data = await request(`/ocorrencias/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return data.ocorrencia;
  },

  async getHistory(id, token) {
    const data = await request(`/ocorrencias/${id}/historico`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    return data.historico || [];
  },

  // ---------- equipe de socorro ----------

  // Para o socorrista, o backend só devolve os chamados da unidade dele.
  async listOccurrences(token) {
    const data = await request('/ocorrencias', { headers: { Authorization: `Bearer ${token}` } });
    return data.ocorrencias || [];
  },

  async getUnits(token) {
    const data = await request('/unidades', { headers: { Authorization: `Bearer ${token}` } });
    return data.unidades || [];
  },

  // Aceitar (aceite: true) ou recusar com motivo; na recusa o backend encaminha para a próxima unidade.
  async respondOccurrence(id, { aceite, motivo }, token) {
    return request(`/ocorrencias/${id}/resposta`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(motivo ? { aceite, motivo } : { aceite }),
    });
  },

  async updateStatus(id, status, token) {
    return request(`/ocorrencias/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status }),
    });
  },
};