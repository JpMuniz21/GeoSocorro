// Cálculo de proximidade entre a ocorrência e as bases das unidades.

const temCoordenadas = (p) => Number.isFinite(p?.latitude) && Number.isFinite(p?.longitude);

// Distância em linha reta (km) entre dois pontos, pela fórmula de Haversine.
function calcularHaversine(lat1, lon1, lat2, lon2) {
  const R = 6371; // raio da Terra em km
  const rad = (g) => (g * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

// Ordena as unidades da mais próxima para a mais distante da ocorrência.
// Unidades sem coordenadas (ou ocorrência sem coordenadas) ficam no fim, com distanciaKm null.
function ranquearUnidadesPorProximidade(ocorrencia, unidades) {
  return unidades
    .map((unidade) => ({
      ...unidade,
      distanciaKm:
        temCoordenadas(ocorrencia) && temCoordenadas(unidade)
          ? calcularHaversine(ocorrencia.latitude, ocorrencia.longitude, unidade.latitude, unidade.longitude)
          : null,
    }))
    .sort((a, b) => (a.distanciaKm ?? Infinity) - (b.distanciaKm ?? Infinity));
}

// Ids das unidades disponíveis com coordenadas, da mais próxima para a mais distante.
// Usado como fila de despacho automático (recusa → próxima mais perto).
function candidatasPorProximidade(ocorrencia, unidades) {
  if (!temCoordenadas(ocorrencia)) return [];
  return ranquearUnidadesPorProximidade(
    ocorrencia,
    unidades.filter((u) => u.status === "disponivel" && temCoordenadas(u))
  ).map((u) => u.id);
}

module.exports = { calcularHaversine, ranquearUnidadesPorProximidade, candidatasPorProximidade, temCoordenadas };
