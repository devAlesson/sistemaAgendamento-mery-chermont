// ==========================================================
// TELA: FINANCEIRO — resumo do período.
// ==========================================================
import * as api from '../../api/index.js';
import { h, preencher, icone } from '../../utils/dom.js';
import { moeda, isoDia } from '../../utils/formato.js';
import { montarPainel, tratarErro } from './layout.js';

const { conteudo } = await montarPainel({ pagina: 'financeiro', titulo: 'Financeiro' });

const hoje = new Date();
const PERIODOS = [
  { id: 'mes', texto: 'Este mês', de: () => isoDia(new Date(hoje.getFullYear(), hoje.getMonth(), 1)), ate: () => isoDia(hoje) },
  { id: '7', texto: 'Últimos 7 dias', de: () => isoDia(new Date(hoje.getTime() - 6 * 86400000)), ate: () => isoDia(hoje) },
  { id: '30', texto: 'Últimos 30 dias', de: () => isoDia(new Date(hoje.getTime() - 29 * 86400000)), ate: () => isoDia(hoje) }
];
let periodo = '30';

const pilulas = h('div', { class: 'pilulas', role: 'group', 'aria-label': 'Período' });
const area = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px' } });
conteudo.append(pilulas, area);
desenharPilulas();
carregar();

function desenharPilulas() {
  preencher(pilulas, PERIODOS.map(p => h('button', {
    type: 'button', class: 'pilula', 'aria-pressed': String(p.id === periodo),
    onclick: () => { periodo = p.id; desenharPilulas(); carregar(); }
  }, p.texto)));
}

async function carregar() {
  const p = PERIODOS.find(x => x.id === periodo);
  try {
    const r = await api.resumoFinanceiro({ deIso: p.de(), ateIso: p.ate() });
    const maior = Math.max(1, ...r.servicosMaisFeitos.map(s => s.qtd));
    const totalMetodos = Math.max(0.01, r.porMetodo.pix + r.porMetodo.dinheiro + r.porMetodo.cartao);
    preencher(area,
      h('div', { class: 'numeros' },
        numero('Recebido', moeda(r.recebido), `serviços ${moeda(r.recebidoServicos)} · loja ${moeda(r.recebidoLoja)}`),
        numero('Atendimentos', r.atendimentos, `ticket médio ${moeda(r.ticketMedio)}`),
        numero('Vendas da loja', moeda(r.loja.valor), `${r.loja.vendas} venda${r.loja.vendas === 1 ? '' : 's'} · ${r.loja.itens} produto${r.loja.itens === 1 ? '' : 's'}`),
        numero('A receber', moeda(r.aReceber), 'restante dos confirmados'),
        numero('Faltas', r.faltas, `sinais retidos: ${moeda(r.sinaisRetidos)}`)),
      r.pendente.quantidade ? h('a', { class: 'aviso aviso-atencao', href: 'pendencias.html', style: { fontWeight: '600' } }, icone('dinheiro'),
        h('span', {}, `${moeda(r.pendente.valor)} em aberto com clientes (${r.pendente.quantidade} pendência${r.pendente.quantidade > 1 ? 's' : ''}). Ver pendências →`)) : null,
      r.porProfissional.length > 1 ? h('div', { class: 'card' },
        h('h2', { style: { marginBottom: '12px' } }, 'Por profissional'),
        h('p', { class: 'texto-suave texto-pequeno', style: { marginBottom: '8px' } }, 'Atendimentos concluídos no período e o valor dos serviços. Ajuda a calcular o repasse de cada uma.'),
        r.porProfissional.map(p => h('div', { class: 'linha-info' }, h('span', {}, `${p.nome} · ${p.atendimentos} atendimento${p.atendimentos === 1 ? '' : 's'}`), h('span', {}, moeda(p.valor))))) : null,
      h('div', { class: 'duas-colunas' },
        h('div', { class: 'card' },
          h('h2', { style: { marginBottom: '12px' } }, 'Serviços mais feitos'),
          r.servicosMaisFeitos.length ? r.servicosMaisFeitos.map(s => h('div', { style: { marginBottom: '12px' } },
            h('div', { class: 'linha-info', style: { padding: '0 0 4px' } }, h('span', {}, s.nome), h('span', {}, `${s.qtd}×`)),
            h('div', { class: 'barra-progresso' }, h('span', { style: { width: `${(s.qtd / maior) * 100}%` } }))))
            : h('p', { class: 'texto-suave' }, 'Sem atendimentos concluídos no período.')),
        h('div', { class: 'card' },
          h('h2', { style: { marginBottom: '12px' } }, 'Como recebeu'),
          [['pix', 'Pix'], ['dinheiro', 'Dinheiro'], ['cartao', 'Cartão']].map(([k, t]) => h('div', { style: { marginBottom: '12px' } },
            h('div', { class: 'linha-info', style: { padding: '0 0 4px' } }, h('span', {}, t), h('span', {}, moeda(r.porMetodo[k]))),
            h('div', { class: 'barra-progresso' }, h('span', { style: { width: `${(r.porMetodo[k] / totalMetodos) * 100}%` } })))))),
      h('div', { class: 'card' },
        h('h2', { style: { marginBottom: '12px' } }, 'Produtos mais vendidos'),
        r.loja.maisVendidos.length ? r.loja.maisVendidos.map(pv => h('div', { class: 'linha-info' }, h('span', {}, pv.nome), h('span', {}, `${pv.qtd} un.`)))
          : h('p', { class: 'texto-suave' }, 'Nenhuma venda da loja no período.')),
      h('div', { class: 'aviso aviso-info' }, icone('info'),
        h('span', {}, `Cancelados no período: ${r.cancelados}. Os valores do Pix vão direto para a conta do Mercado Pago da Mery.`))
    );
  } catch (e) { tratarErro(e); }
}

function numero(rotulo, valor, apoio) {
  return h('div', { class: 'numero' }, h('small', {}, rotulo), h('strong', {}, valor), h('span', {}, apoio));
}
