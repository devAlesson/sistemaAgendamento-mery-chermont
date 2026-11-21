// ==========================================================
// REGRAS DE PAGAMENTO — sinal, restante e quanto já foi pago.
// No sistema real, o servidor recalcula tudo isso: o valor que
// vale é o do servidor, nunca o que veio do navegador.
// ==========================================================
import { centavos } from '../utils/formato.js';

export function totalServicos(servicos) {
  return centavos(servicos.reduce((soma, s) => soma + Number(s.preco), 0));
}

export function duracaoServicos(servicos) {
  return servicos.reduce((soma, s) => soma + Number(s.duracaoMinutos), 0);
}

export function calcularSinal(total, percentual) {
  return centavos(total * (percentual / 100));
}

export function totalPago(agendamento) {
  return centavos((agendamento.pagamentos || []).reduce((soma, p) => soma + p.valor, 0));
}

export function faltaPagar(agendamento) {
  return Math.max(0, centavos(agendamento.total - totalPago(agendamento)));
}

export const METODOS_PAGAMENTO = [
  { valor: 'pix', texto: 'Pix' },
  { valor: 'dinheiro', texto: 'Dinheiro' },
  { valor: 'cartao', texto: 'Cartão' }
];
