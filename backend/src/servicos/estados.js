// Máquina de estados das ocorrências (função pura, sem banco).
const { STATUS: S, PERFIS: P } = require("../constantes");

// "statusAtual>novoStatus" -> perfis autorizados a fazer a transição
const TRANSICOES = {
  [`${S.ABERTA}>${S.NOTIFICADA}`]: [P.CENTRAL, P.ADMIN],
  [`${S.ABERTA}>${S.CANCELADA}`]: [P.CENTRAL, P.ADMIN],
  [`${S.NOTIFICADA}>${S.ACEITA}`]: [P.SOCORRISTA],
  [`${S.NOTIFICADA}>${S.ABERTA}`]: [P.SOCORRISTA], // recusa: volta para reencaminhar
  [`${S.NOTIFICADA}>${S.CANCELADA}`]: [P.CENTRAL, P.ADMIN],
  // A equipe confirma o aceite, mas é a Central que comunica oficialmente ao
  // cidadão que a viatura saiu. Assim, o painel da Central pode registrar o
  // deslocamento e o app mobile recebe a atualização pelo histórico.
  [`${S.ACEITA}>${S.EM_DESLOCAMENTO}`]: [P.SOCORRISTA, P.CENTRAL, P.ADMIN],
  [`${S.ACEITA}>${S.CANCELADA}`]: [P.CENTRAL, P.ADMIN],
  // Normalmente a equipe finaliza pelo app; a Central pode finalizar como
  // reserva (ex.: equipe sem sinal ao concluir o atendimento).
  [`${S.EM_DESLOCAMENTO}>${S.FINALIZADA}`]: [P.SOCORRISTA, P.CENTRAL, P.ADMIN],
  [`${S.EM_DESLOCAMENTO}>${S.CANCELADA}`]: [P.CENTRAL, P.ADMIN],
};

function transicaoExiste(atual, novo) {
  return Object.prototype.hasOwnProperty.call(TRANSICOES, `${atual}>${novo}`);
}

function podeTransicionar(atual, novo, perfil) {
  return transicaoExiste(atual, novo) && TRANSICOES[`${atual}>${novo}`].includes(perfil);
}

module.exports = { podeTransicionar, transicaoExiste, TRANSICOES };
