// ==========================================================
// TELA: LOJA — produtos (com foto), estoque, filtros e vendas.
// ==========================================================
import * as api from '../../api/index.js';
import { h, preencher, icone, toast, abrirModal, campo, confirmar, mostrarErroCampo } from '../../utils/dom.js';
import { moeda, dataCompleta, hora, isoDia } from '../../utils/formato.js';
import { METODOS_PAGAMENTO } from '../../regras/pagamento.js';
import { validarImagem, TIPOS_IMAGEM } from '../../utils/validacao.js';
import { reduzirImagem } from '../../utils/imagem.js';
import { montarPainel, tratarErro } from './layout.js';
import { abrirVenda } from './venda.js';

const { conteudo, acoes } = await montarPainel({ pagina: 'loja', titulo: 'Loja' });
acoes.append(
  h('button', { type: 'button', class: 'btn btn-secundario', onclick: () => modalProduto() }, icone('mais'), 'Novo produto'),
  h('button', { type: 'button', class: 'btn btn-primario', onclick: () => abrirVenda({ aoConcluir: carregar }) }, icone('sacola'), 'Registrar venda')
);

const ESTOQUE_BAIXO = 3;
const FILTROS = [
  { id: 'todos', texto: 'Todos' },
  { id: 'baixo', texto: 'Estoque baixo' },
  { id: 'esgotado', texto: 'Esgotados' },
  { id: 'oculto', texto: 'Ocultos' }
];
const estado = { produtos: [], filtro: 'todos', busca: '', categoria: '' };

const busca = h('input', { type: 'search', class: 'entrada', placeholder: 'Buscar produto', 'aria-label': 'Buscar produto' });
busca.addEventListener('input', () => { estado.busca = busca.value; desenharProdutos(); });
const selectCategoria = h('select', { class: 'entrada', 'aria-label': 'Categoria', style: { width: 'auto' } });
selectCategoria.addEventListener('change', () => { estado.categoria = selectCategoria.value; desenharProdutos(); });
const pilulas = h('div', { class: 'pilulas', role: 'group', 'aria-label': 'Filtrar produtos' });
const areaAviso = h('div', {});
const areaProdutos = h('div', { class: 'grade-produtos' });
const areaVendas = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } });

conteudo.append(
  areaAviso,
  h('div', { class: 'filtros-loja' }, h('div', { style: { flex: '1 1 220px' } }, busca), selectCategoria),
  pilulas, areaProdutos,
  h('h2', { style: { marginTop: '8px' } }, 'Vendas dos últimos 30 dias'), areaVendas
);
carregar();

async function carregar() {
  try {
    const hoje = new Date();
    const [produtos, vendas] = await Promise.all([
      api.listarProdutos(),
      api.listarVendas({ deIso: isoDia(new Date(hoje.getTime() - 29 * 86400000)), ateIso: isoDia(hoje) })
    ]);
    estado.produtos = produtos;
    const categorias = [...new Set(produtos.map(p => p.categoria || 'Outros'))].sort();
    preencher(selectCategoria, h('option', { value: '' }, 'Todas as categorias'),
      categorias.map(c => h('option', { value: c, selected: c === estado.categoria }, c)));
    const baixos = produtos.filter(p => p.ativo && p.estoque <= ESTOQUE_BAIXO);
    preencher(areaAviso, baixos.length ? h('div', { class: 'aviso aviso-atencao' }, icone('info'),
      h('span', {}, `Estoque baixo: ${baixos.map(p => `${p.nome} (${p.estoque})`).join(', ')}.`)) : '');
    desenharProdutos();
    desenharVendas(vendas);
  } catch (e) { tratarErro(e); }
}

function filtrar(p) {
  if (estado.filtro === 'baixo' && !(p.ativo && p.estoque > 0 && p.estoque <= ESTOQUE_BAIXO)) return false;
  if (estado.filtro === 'esgotado' && p.estoque > 0) return false;
  if (estado.filtro === 'oculto' && p.ativo) return false;
  if (estado.categoria && (p.categoria || 'Outros') !== estado.categoria) return false;
  if (estado.busca && !p.nome.toLowerCase().includes(estado.busca.trim().toLowerCase())) return false;
  return true;
}

function desenharProdutos() {
  preencher(pilulas, FILTROS.map(f => h('button', {
    type: 'button', class: 'pilula', 'aria-pressed': String(estado.filtro === f.id),
    onclick: () => { estado.filtro = f.id; desenharProdutos(); }
  }, f.texto)));
  const lista = estado.produtos.filter(filtrar);
  preencher(areaProdutos, lista.length ? lista.map(cartaoProduto)
    : h('div', { class: 'vazio', style: { gridColumn: '1 / -1' } }, 'Nenhum produto nesse filtro.'));
}

function cartaoProduto(p) {
  const qtd = h('strong', { 'aria-live': 'polite' }, p.estoque);
  const mudar = async (delta) => {
    try { p.estoque = await api.ajustarEstoque(p.id, delta); qtd.textContent = p.estoque; } catch (e) { tratarErro(e); }
  };
  const etiqueta = p.estoque === 0 ? h('span', { class: 'chip status-pendente' }, 'Esgotado')
    : p.estoque <= ESTOQUE_BAIXO ? h('span', { class: 'chip status-pendente' }, 'Estoque baixo') : null;
  return h('div', { class: 'card cartao-produto', style: { opacity: p.ativo ? '1' : '0.55' } },
    h('div', { class: 'foto-produto' },
      p.foto ? h('img', { src: p.foto, alt: p.nome }) : icone('sacola', 28),
      etiqueta ? h('div', { class: 'foto-produto-etiqueta' }, etiqueta) : null),
    h('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px' } },
      h('span', { class: 'texto-suave texto-pequeno' }, p.categoria || 'Outros'),
      h('strong', {}, p.nome),
      h('strong', { style: { color: 'var(--cor-primaria)' } }, moeda(p.preco))),
    h('div', { class: 'linha-info', style: { alignItems: 'center' } },
      h('span', {}, 'Estoque'),
      h('div', { class: 'contador' },
        h('button', { type: 'button', class: 'btn btn-secundario btn-icone', 'aria-label': `Diminuir estoque de ${p.nome}`, onclick: () => mudar(-1) }, '−'),
        qtd,
        h('button', { type: 'button', class: 'btn btn-secundario btn-icone', 'aria-label': `Aumentar estoque de ${p.nome}`, onclick: () => mudar(1) }, '+'))),
    h('div', { style: { display: 'flex', gap: '6px', marginTop: 'auto' } },
      h('button', { type: 'button', class: 'btn btn-secundario', style: { flex: '1' }, onclick: () => modalProduto(p) }, 'Editar'),
      h('button', { type: 'button', class: 'btn btn-fantasma', onclick: async () => {
        try { await api.alternarProduto(p.id); toast(p.ativo ? 'Produto oculto da página.' : 'Produto visível na página.'); carregar(); } catch (e) { tratarErro(e); }
      } }, p.ativo ? 'Ocultar' : 'Mostrar'))
  );
}

function desenharVendas(vendas) {
  preencher(areaVendas, vendas.length ? vendas.map(v => h('div', { class: 'card', style: { display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', opacity: v.status === 'ativa' ? '1' : '0.5' } },
    h('div', { style: { flex: '1 1 220px', minWidth: '0' } },
      h('strong', { class: 'texto-pequeno' }, v.itens.map(i => `${i.qtd}× ${i.nome}`).join(', ')),
      h('p', { class: 'texto-suave texto-pequeno' }, `${dataCompleta(v.em)} ${hora(v.em)} · ${v.cliente?.nome || 'sem cliente'}${v.pagamentos[0] ? ' · ' + (METODOS_PAGAMENTO.find(m => m.valor === v.pagamentos[0].metodo)?.texto || '') : ''}`)),
    v.status !== 'ativa' ? h('span', { class: 'chip' }, 'Cancelada')
      : v.faltaPagar > 0 ? h('span', { class: 'chip status-pendente' }, `Pendente ${moeda(v.faltaPagar)}`) : null,
    h('strong', {}, moeda(v.total)),
    v.status === 'ativa' ? h('button', { type: 'button', class: 'btn btn-fantasma', onclick: async () => {
      if (!(await confirmar('Cancelar venda?', 'Os produtos voltam para o estoque.', 'Cancelar venda', true))) return;
      try { await api.cancelarVenda(v.id); toast('Venda cancelada e estoque devolvido.'); carregar(); } catch (e) { tratarErro(e); }
    } }, 'Cancelar') : null))
    : h('div', { class: 'vazio' }, 'Nenhuma venda nos últimos 30 dias. Use "Registrar venda".'));
}

function modalProduto(p = null) {
  let foto;
  const previa = h('div', { class: 'foto-produto', style: { maxWidth: '160px' } });
  const desenharPrevia = (f) => preencher(previa, f ? h('img', { src: f, alt: 'Prévia' }) : icone('foto', 28));
  desenharPrevia(p?.foto || null);
  const fFoto = h('div', { class: 'campo' },
    h('label', { for: 'l-foto' }, 'Foto do produto'),
    h('input', { type: 'file', id: 'l-foto', accept: TIPOS_IMAGEM.join(','), onchange: async (e) => {
      const erro = validarImagem(e.target.files[0]);
      if (erro) return mostrarErroCampo(fFoto, erro);
      try { foto = await reduzirImagem(e.target.files[0], 600, 0.82); desenharPrevia(foto); } catch (err) { mostrarErroCampo(fFoto, err.message); }
    } }),
    h('span', { class: 'dica' }, 'Foto quadrada, com fundo limpo, fica mais bonita na página.'));
  const fNome = campo({ id: 'l-nome', rotulo: 'Nome', valor: p?.nome || '', atributos: { maxlength: 60 } });
  const fCat = campo({ id: 'l-cat', rotulo: 'Categoria', valor: p?.categoria || '', atributos: { maxlength: 30, placeholder: 'Esmaltes, Cuidados, Acessórios…' } });
  const fPreco = campo({ id: 'l-preco', rotulo: 'Preço (R$)', tipo: 'number', valor: p?.preco ?? '', atributos: { step: '0.01', min: '0', inputmode: 'decimal' } });
  const fEst = campo({ id: 'l-est', rotulo: 'Estoque', tipo: 'number', valor: p?.estoque ?? 0, atributos: { step: '1', min: '0' } });
  const fDesc = campo({ id: 'l-desc', rotulo: 'Descrição curta', valor: p?.descricao || '', atributos: { maxlength: 200 } });
  abrirModal({
    titulo: p ? 'Editar produto' : 'Novo produto',
    conteudo: h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
      previa, fFoto, fNome, fCat, h('div', { class: 'grade-campos' }, fPreco, fEst), fDesc),
    acoes: [
      { texto: 'Cancelar' },
      { texto: 'Salvar', classe: 'btn-primario', aoClicar: async () => {
        try {
          await api.salvarProduto({ id: p?.id, nome: fNome.querySelector('input').value, categoria: fCat.querySelector('input').value,
            preco: fPreco.querySelector('input').value, estoque: fEst.querySelector('input').value,
            descricao: fDesc.querySelector('input').value, foto });
          toast('Produto salvo.', 'sucesso'); carregar();
        } catch (e) { tratarErro(e); return false; }
      } }
    ]
  });
}
