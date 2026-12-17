// ==========================================================
// REGRAS DE PAGAMENTO — sinal, restante e quanto já foi pago.
// No sistema real, o servidor recalcula tudo isso: o valor que
// vale é o do servidor, nunca o que veio do navegador.
// ==========================================================
import { centavos } from '../utils/formato.js';

/**
 * Preço de um serviço com uma profissional.
 * Cada profissional pode ter o próprio preço; se não tiver, vale o preço do serviço.
 */
export function precoServico(servico, profissional = null) {
  const proprio = profissional?.precos?.[servico.id];
  return centavos(proprio !== undefined && proprio !== null && proprio !== '' ? proprio : servico.preco);
}

export function totalServicos(servicos, profissional = null) {
  return centavos(servicos.reduce((soma, s) => soma + precoServico(s, profissional), 0));
}

/** Menor preço de um serviço entre as profissionais que fazem (para "a partir de") */
export function menorPreco(servico, profissionais) {
  const quem = profissionais.filter(p => p.servicoIds.includes(servico.id));
  if (!quem.length) return centavos(servico.preco);
  return Math.min(...quem.map(p => precoServico(servico, p)));
}

/** Os preços variam conforme a profissional? */
export function precoVaria(servico, profissionais) {
  const precos = new Set(profissionais.filter(p => p.servicoIds.includes(servico.id)).map(p => precoServico(servico, p)));
  return precos.size > 1;
}

/** Soma dos adicionais lançados no fechamento (unha quebrada, reparo...) */
export function totalAdicionais(agendamento) {
  return centavos((agendamento.adicionais || []).reduce((soma, x) => soma + x.valor, 0));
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
