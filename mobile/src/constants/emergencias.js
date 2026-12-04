// Tipos de emergência usados no fluxo de solicitação e no acompanhamento.
export const EMERGENCIAS = [
  { id: 'EMERGENCIA_MEDICA', icon: 'medkit', title: 'Emergência médica', text: 'Mal súbito, dor no peito, dificuldade para respirar' },
  { id: 'ACIDENTE_TRANSITO', icon: 'car', title: 'Acidente de trânsito', text: 'Colisões, atropelamentos ou vítimas na via' },
  { id: 'INCENDIO', icon: 'flame', title: 'Incêndio', text: 'Fumaça, fogo ou risco de explosão' },
  { id: 'VIOLENCIA', icon: 'shield', title: 'Violência', text: 'Agressões ou risco à vida' },
  { id: 'OUTROS', icon: 'ellipsis-horizontal', title: 'Outros', text: 'Outra situação que requer ajuda' },
];

export function nomeDaEmergencia(id) {
  return EMERGENCIAS.find((item) => item.id === id)?.title || 'Solicitação de ajuda';
}
