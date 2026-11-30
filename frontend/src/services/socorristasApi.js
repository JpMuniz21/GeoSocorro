// Camada de integração do painel operacional com a API do GeoSocorro.
const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

// Enquanto o CRUD de unidades não é exposto pelo backend, estas são as duas
// unidades já existentes no repositório em memória e aptas a receber despacho.
const unidadesDisponiveis = [
  { id: 1, nome: 'Unidade 1', tipo: 'SAMU', base: 'Base Norte', status: 'DISPONÍVEL' },
  { id: 2, nome: 'Unidade 2', tipo: 'SAMU', base: 'Base Sul', status: 'DISPONÍVEL' },
];

async function request(path, { token, ...options } = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {}),
      },
    });
  } catch {
    throw new Error('Não foi possível conectar ao backend. Verifique se ele está em execução.');
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data?.erro?.mensagem || 'Não foi possível concluir a operação.');
  return data;
}

export const socorristasApi = {
  login({ email, senha }) {
    return request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, senha }),
    });
  },

  async getOcorrencias(token) {
    const data = await request('/ocorrencias', { token });
    return data.ocorrencias || [];
  },

  async despachar(id, unidadeId, token) {
    return request(`/ocorrencias/${id}/notificar`, {
      method: 'POST',
      token,
      body: JSON.stringify({ unidadeId }),
    });
  },

  async atualizarStatus(id, status, token) {
    return request(`/ocorrencias/${id}/status`, {
      method: 'PATCH',
      token,
      body: JSON.stringify({ status }),
    });
  },

  async getHistorico(id, token) {
    const data = await request(`/ocorrencias/${id}/historico`, { token });
    return (data.historico || []).map((item) => ({
      acao: item.acao,
      descricao: item.motivo || 'Atualização registrada pela operação.',
      timestamp: item.em,
    }));
  },

  async getUnidades() {
    return unidadesDisponiveis;
  },
};
