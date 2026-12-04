// Tipos de emergência usados no fluxo de solicitação e no acompanhamento.
export const EMERGENCIAS = [
  { id: 'EMERGENCIA_MEDICA', icon: 'medkit', title: 'Emergência médica', text: 'Mal súbito, dor no peito, dificuldade para respirar' },
  { id: 'ACIDENTE_TRANSITO', icon: 'car', title: 'Acidente de trânsito', text: 'Colisões, atropelamentos ou vítimas na via' },
  { id: 'INCENDIO', icon: 'flame', title: 'Incêndio', text: 'Fumaça, fogo ou risco de explosão' },
  { id: 'VIOLENCIA', icon: 'shield', title: 'Violência', text: 'Agressões ou risco à vida' },
  { id: 'OUTROS', icon: 'ellipsis-horizontal', title: 'Outros', text: 'Outra situação que requer ajuda' },
];

// O app envia o tipo como "EMERGENCIA MEDICA" (com espaço); aceita os dois formatos.
function buscar(tipo) {
  const id = String(tipo || '').trim().toUpperCase().replace(/\s+/g, '_');
  return EMERGENCIAS.find((item) => item.id === id);
}

// Nome amigável do tipo. Tipos livres (ex.: registrados pela Central) aparecem como vieram.
export function nomeDaEmergencia(tipo) {
  return buscar(tipo)?.title || (tipo ? String(tipo) : 'Solicitação de ajuda');
}

export function iconeDaEmergencia(tipo) {
  return buscar(tipo)?.icon || 'medical';
}
