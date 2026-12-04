const temCoordenadas = (p) => Number.isFinite(p?.latitude) && Number.isFinite(p?.longitude);

// Distância em linha reta (km) entre dois pontos { latitude, longitude }, ou null.
export function distanciaKm(a, b) {
  if (!temCoordenadas(a) || !temCoordenadas(b)) return null;
  const rad = (g) => (g * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLon = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatarKm(km) {
  return km === null ? null : `${km.toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })} km`;
}

// Link de rota no Google Maps (funciona no navegador, Android e iOS).
export function linkDeRota(ocorrencia) {
  if (temCoordenadas(ocorrencia)) {
    return `https://www.google.com/maps/dir/?api=1&destination=${ocorrencia.latitude},${ocorrencia.longitude}`;
  }
  const endereco = [ocorrencia.rua, ocorrencia.numero, ocorrencia.bairro, ocorrencia.cidade, ocorrencia.estado].filter(Boolean).join(', ');
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(endereco)}`;
}
