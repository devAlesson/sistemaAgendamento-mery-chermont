// ==========================================================
// TELA: PENDÊNCIAS (só a dona)
// Tudo que alguma cliente ficou devendo: resto de atendimento,
// adicionais e compras da loja "para pagar depois".
// ==========================================================
import * as api from '../../api/index.js';
import { h, preencher, icone, toast, abrirModal, campo } from '../../utils/dom.js';
import { moeda, dataCompleta, primeiroNome } from '../../utils/formato.js';
import { METODOS_PAGAMENTO } from '../../regras/pagamento.js';
import { montarPainel, tratarErro } from './layout.js';

const { conteudo } = await montarPainel({ pagina: 'pendencias', titulo: 'Pendências' });
const areaTotal = h('div', {});
const area = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } });
conteudo.append(areaTotal, area);
carregar();

async function carregar() {
  try {
    const lista = await api.listarPendencias();
    const total = lista.reduce((t, x) => t + x.valor, 0);
    preencher(areaTotal, lista.length
      ? h('div', { class: 'total-pendente' },
        h('div', {}, h('small', {}, 'Total em aberto'), h('strong', {}, moeda(total))),
        h('span', {}, `${lista.length} pendência${lista.length > 1 ? 's' : ''}`))
      : '');
    preencher(area, lista.length ? lista.map(cartao)
      : h('div', { class: 'vazio' }, h('strong', {}, 'Nenhuma pendência'), 'Todas as clientes estão em dia.'));
  } catch (e) { tratarErro(e); }
}

function cartao(x) {
  const nome = x.cliente?.nome || 'Venda sem cliente';
  const cobranca = `Oi, ${primeiroNome(nome)}! Passando para lembrar do valor de ${moeda(x.valor)} que ficou em aberto (${x.descricao}, ${dataCompleta(x.data)}). Pode pagar pelo Pix ou na sua próxima visita. Obrigada!`;
  return h('div', { class: 'card cartao-pendencia' },
    h('div', { class: 'cartao-pendencia-topo' },
      h('div', { style: { minWidth: '0' } },
        h('strong', {}, nome),
        h('p', { class: 'texto-suave texto-pequeno' }, `${x.tipo === 'venda' ? 'Compra na loja' : 'Atendimento'} · ${dataCompleta(x.data)}`)),
      h('strong', { class: 'valor-pendente' }, moeda(x.valor))),
    h('p', { class: 'texto-pequeno' }, x.descricao),
    x.valor < x.total ? h('p', { class: 'texto-suave texto-pequeno' }, `Total era ${moeda(x.total)}; já pagou ${moeda(x.total - x.valor)}.`) : null,
    h('div', { class: 'botoes-link' },
      h('button', { type: 'button', class: 'btn btn-primario', onclick: () => modalReceber(x) }, icone('dinheiro'), 'Receber'),
      x.cliente?.telefone ? h('a', { class: 'btn btn-secundario', href: `https://wa.me/55${x.cliente.telefone}?text=${encodeURIComponent(cobranca)}`, target: '_blank', rel: 'noopener noreferrer' }, icone('whatsapp'), 'Lembrar no WhatsApp') : null,
      x.tipo === 'atendimento' ? h('a', { class: 'btn btn-fantasma', href: `atendimento.html?id=${encodeURIComponent(x.id)}` }, 'Ver atendimento') : null)
  );
}

function modalReceber(x) {
  let metodo = 'pix';
  const pilulas = h('div', { class: 'pilulas', role: 'group', 'aria-label': 'Forma de pagamento' },
    METODOS_PAGAMENTO.map(m => h('button', {
      type: 'button', class: 'pilula', 'aria-pressed': String(m.valor === metodo),
      onclick: (e) => { metodo = m.valor; pilulas.querySelectorAll('.pilula').forEach(b => b.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); }
    }, m.texto)));
  const fValor = campo({ id: 'pd-valor', rotulo: 'Valor recebido (R$)', tipo: 'number', valor: x.valor.toFixed(2), atributos: { step: '0.01', min: '0.01', max: String(x.valor) } });
  abrirModal({
    titulo: `Receber de ${x.cliente?.nome || 'cliente'}`,
    conteudo: h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
      h('p', { class: 'texto-suave texto-pequeno' }, x.descricao), pilulas, fValor),
    acoes: [
      { texto: 'Cancelar' },
      { texto: 'Confirmar recebimento', classe: 'btn-primario', aoClicar: async () => {
        const valor = Number(fValor.querySelector('input').value);
        try {
          if (x.tipo === 'venda') await api.receberVenda(x.id, { metodo, valor });
          else await api.registrarPagamento(x.id, { metodo, valor });
          toast('Recebimento registrado.', 'sucesso');
          location.reload(); // atualiza a lista e o número vermelho do menu
        } catch (e) { tratarErro(e); return false; }
      } }
    ]
  });
}
