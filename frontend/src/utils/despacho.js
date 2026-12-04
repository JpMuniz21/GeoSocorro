// Apoio ao despacho por proximidade. As distâncias vêm calculadas do backend
// (campo unidadesPorDistancia de cada ocorrência, visível só para a Central).

export const temCoordenadas = (p) => Number.isFinite(p?.latitude) && Number.isFinite(p?.longitude);

export function formatarKm(km) {
  if (km === null || km === undefined) return 'distância desconhecida';
  return `${km.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} km`;
}

// Unidades disponíveis para despachar, da mais próxima para a mais distante.
// Sem distâncias (ocorrência sem GPS), mantém a ordem original.
export function unidadesParaDespacho(ocorrencia, unidades) {
  const disponiveis = unidades.filter((u) => u.status === 'disponivel');
  const distancias = new Map((ocorrencia?.unidadesPorDistancia || []).map((u) => [u.id, u.distanciaKm]));
  return disponiveis
    .map((u) => ({ ...u, distanciaKm: distancias.get(u.id) ?? null }))
    .sort((a, b) => (a.distanciaKm ?? Infinity) - (b.distanciaKm ?? Infinity));
}

// A unidade disponível mais próxima (só quando a distância é conhecida).
export function unidadeSugerida(ocorrencia, unidades) {
  const [primeira] = unidadesParaDespacho(ocorrencia, unidades);
  return primeira && primeira.distanciaKm !== null ? primeira : null;
}

// Texto do botão de despacho: "Despachar Unidade 2 · 1,2 km".
export function rotuloDespacho(unidade) {
  return unidade.distanciaKm === null ? `Despachar ${unidade.nome}` : `Despachar ${unidade.nome} · ${formatarKm(unidade.distanciaKm)}`;
}
