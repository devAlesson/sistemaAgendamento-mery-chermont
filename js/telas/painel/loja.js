// ==========================================================
// TELA: LOJA — produtos e estoque.
// ==========================================================
import * as api from '../../api/index.js';
import { h, preencher, icone, toast, abrirModal, campo } from '../../utils/dom.js';
import { moeda } from '../../utils/formato.js';
import { montarPainel, tratarErro } from './layout.js';

const { conteudo, acoes } = await montarPainel({ pagina: 'loja', titulo: 'Loja' });
acoes.append(h('button', { type: 'button', class: 'btn btn-primario', onclick: () => modalProduto() }, icone('mais'), 'Novo produto'));
const areaAviso = h('div', {});
const area = h('div', {});
conteudo.append(areaAviso, area);
carregar();

async function carregar() {
  try {
    const lista = await api.listarProdutos();
    const baixos = lista.filter(p => p.ativo && p.estoque <= 3);
    preencher(areaAviso, baixos.length ? h('div', { class: 'aviso aviso-atencao' }, icone('info'),
      h('span', {}, `Estoque baixo: ${baixos.map(p => `${p.nome} (${p.estoque})`).join(', ')}.`)) : '');
    preencher(area, h('div', { class: 'tabela-caixa' }, h('table', { class: 'tabela' },
      h('thead', {}, h('tr', {}, h('th', {}, 'Produto'), h('th', {}, 'Preço'), h('th', {}, 'Estoque'), h('th', {}, ''))),
      h('tbody', {}, lista.map(p => {
        const qtd = h('strong', { style: { minWidth: '28px', textAlign: 'center' }, 'aria-live': 'polite' }, p.estoque);
        const mudar = async (delta) => {
          try { qtd.textContent = await api.ajustarEstoque(p.id, delta); } catch (e) { tratarErro(e); }
        };
        return h('tr', { style: { opacity: p.ativo ? '1' : '0.55' } },
          h('td', {}, h('strong', {}, p.nome), h('div', { class: 'texto-suave texto-pequeno' }, p.ativo ? p.descricao : 'Oculto na página')),
          h('td', {}, moeda(p.preco)),
          h('td', {}, h('div', { style: { display: 'flex', alignItems: 'center', gap: '6px' } },
            h('button', { type: 'button', class: 'btn btn-secundario btn-icone', 'aria-label': `Diminuir estoque de ${p.nome}`, onclick: () => mudar(-1) }, '−'),
            qtd,
            h('button', { type: 'button', class: 'btn btn-secundario btn-icone', 'aria-label': `Aumentar estoque de ${p.nome}`, onclick: () => mudar(1) }, '+'))),
          h('td', { style: { textAlign: 'right', whiteSpace: 'nowrap' } },
            h('button', { type: 'button', class: 'btn btn-fantasma', onclick: () => modalProduto(p) }, 'Editar'),
            h('button', { type: 'button', class: 'btn btn-fantasma', onclick: async () => {
              try { await api.alternarProduto(p.id); carregar(); } catch (e) { tratarErro(e); }
            } }, p.ativo ? 'Ocultar' : 'Mostrar'))
        );
      })))));
  } catch (e) { tratarErro(e); }
}

function modalProduto(p = null) {
  const fNome = campo({ id: 'l-nome', rotulo: 'Nome', valor: p?.nome || '', atributos: { maxlength: 60 } });
  const fPreco = campo({ id: 'l-preco', rotulo: 'Preço (R$)', tipo: 'number', valor: p?.preco ?? '', atributos: { step: '0.01', min: '0', inputmode: 'decimal' } });
  const fEst = campo({ id: 'l-est', rotulo: 'Estoque', tipo: 'number', valor: p?.estoque ?? 0, atributos: { step: '1', min: '0' } });
  const fDesc = campo({ id: 'l-desc', rotulo: 'Descrição curta', valor: p?.descricao || '', atributos: { maxlength: 200 } });
  abrirModal({
    titulo: p ? 'Editar produto' : 'Novo produto',
    conteudo: h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } }, fNome, h('div', { class: 'grade-campos' }, fPreco, fEst), fDesc),
    acoes: [
      { texto: 'Cancelar' },
      { texto: 'Salvar', classe: 'btn-primario', aoClicar: async () => {
        try {
          await api.salvarProduto({ id: p?.id, nome: fNome.querySelector('input').value, preco: fPreco.querySelector('input').value,
            estoque: fEst.querySelector('input').value, descricao: fDesc.querySelector('input').value });
          toast('Produto salvo.', 'sucesso'); carregar();
        } catch (e) { tratarErro(e); return false; }
      } }
    ]
  });
}
