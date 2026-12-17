// ==========================================================
// JANELA DE VENDA DA LOJA — usada na tela Loja e no Atendimento.
// Só a dona registra vendas. O estoque baixa sozinho.
// ==========================================================
import * as api from '../../api/index.js';
import { h, preencher, icone, toast, abrirModal, campo } from '../../utils/dom.js';
import { moeda } from '../../utils/formato.js';
import { METODOS_PAGAMENTO } from '../../regras/pagamento.js';
import { tratarErro } from './layout.js';

/**
 * Abre a janela de venda.
 * @param {object} opcoes
 * @param {string|null} opcoes.clienteId  cliente já escolhida (ex.: vindo do atendimento)
 * @param {string|null} opcoes.agendamentoId  liga a venda ao atendimento
 * @param {Function} opcoes.aoConcluir  chamada depois de vender
 */
export async function abrirVenda({ clienteId = null, agendamentoId = null, aoConcluir } = {}) {
  let produtos, clientes;
  try {
    [produtos, clientes] = await Promise.all([api.listarProdutos(), api.listarClientesParaEncaixe()]);
  } catch (e) { return tratarErro(e); }
  const disponiveis = produtos.filter(p => p.ativo && p.estoque > 0);
  const quantidades = {};
  let metodo = 'pix';
  let pendente = false;

  const totalEl = h('strong', { style: { fontSize: '22px' } }, moeda(0));
  const atualizarTotal = () => {
    const total = disponiveis.reduce((t, p) => t + p.preco * (quantidades[p.id] || 0), 0);
    totalEl.textContent = moeda(total);
  };

  const lista = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
    disponiveis.length ? disponiveis.map(p => {
      const qtd = h('strong', { style: { minWidth: '24px', textAlign: 'center' }, 'aria-live': 'polite' }, '0');
      const mudar = (d) => {
        const novo = Math.max(0, Math.min(p.estoque, (quantidades[p.id] || 0) + d));
        quantidades[p.id] = novo; qtd.textContent = novo; atualizarTotal();
      };
      return h('div', { class: 'linha-venda' },
        p.foto ? h('span', { class: 'miniatura-servico', style: { width: '44px', height: '44px', borderRadius: '12px' } }, h('img', { src: p.foto, alt: '' }))
          : h('span', { class: 'icone-bloco tom-rosa', style: { width: '44px', height: '44px' } }, icone('sacola')),
        h('div', { style: { flex: '1', minWidth: '0' } }, h('strong', { class: 'texto-pequeno' }, p.nome),
          h('div', { class: 'texto-suave texto-pequeno' }, `${moeda(p.preco)} · ${p.estoque} em estoque`)),
        h('div', { class: 'contador' },
          h('button', { type: 'button', class: 'btn btn-secundario btn-icone', 'aria-label': `Menos ${p.nome}`, onclick: () => mudar(-1) }, '−'),
          qtd,
          h('button', { type: 'button', class: 'btn btn-secundario btn-icone', 'aria-label': `Mais ${p.nome}`, onclick: () => mudar(1) }, '+')));
    }) : h('div', { class: 'vazio' }, 'Nenhum produto com estoque.'));

  const fCliente = campo({ id: 'v-cliente', rotulo: 'Cliente (opcional)', tipo: 'select', valor: clienteId || '',
    opcoes: [{ valor: '', texto: 'Venda sem cliente' }, ...clientes.map(c => ({ valor: c.id, texto: c.nome }))] });
  if (clienteId) fCliente.querySelector('select').disabled = true;

  const areaPagamento = h('div', {});
  const desenharPagamento = () => preencher(areaPagamento,
    h('div', { class: 'pilulas', role: 'group', 'aria-label': 'Forma de pagamento' },
      [...METODOS_PAGAMENTO, { valor: 'pendente', texto: 'Pagar depois' }].map(m => h('button', {
        type: 'button', class: 'pilula',
        'aria-pressed': String(m.valor === 'pendente' ? pendente : (!pendente && m.valor === metodo)),
        onclick: () => {
          if (m.valor === 'pendente') pendente = true; else { pendente = false; metodo = m.valor; }
          desenharPagamento();
        }
      }, m.texto))),
    pendente ? h('p', { class: 'texto-pequeno', style: { color: 'var(--status-pendente-texto)', fontWeight: '700', marginTop: '8px' } },
      'Fica em Pendências até a cliente pagar.') : null);
  desenharPagamento();

  abrirModal({
    titulo: 'Registrar venda',
    conteudo: h('div', { style: { display: 'flex', flexDirection: 'column', gap: '14px' } },
      lista, fCliente,
      h('span', { class: 'rotulo' }, 'Pagamento'), areaPagamento,
      h('div', { class: 'linha-info', style: { alignItems: 'center' } }, h('span', {}, 'Total'), totalEl)),
    acoes: [
      { texto: 'Cancelar' },
      { texto: 'Vender', classe: 'btn-primario', aoClicar: async () => {
        const itens = Object.entries(quantidades).filter(([, q]) => q > 0).map(([produtoId, qtd]) => ({ produtoId, qtd }));
        try {
          const venda = await api.registrarVenda({
            itens, clienteId: clienteId || fCliente.querySelector('select').value || null,
            agendamentoId, metodo, pendente
          });
          toast(pendente ? `Venda registrada: ${moeda(venda.total)} pendente.` : `Venda de ${moeda(venda.total)} registrada.`, 'sucesso');
          if (aoConcluir) aoConcluir(venda);
        } catch (e) { tratarErro(e); return false; }
      } }
    ]
  });
}
