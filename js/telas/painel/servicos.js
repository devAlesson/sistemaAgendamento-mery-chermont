// ==========================================================
// TELA: SERVIÇOS — o que aparece para a cliente escolher.
// ==========================================================
import * as api from '../../api/index.js';
import { h, preencher, icone, toast, abrirModal, campo } from '../../utils/dom.js';
import { moeda, duracao } from '../../utils/formato.js';
import { montarPainel, tratarErro } from './layout.js';

const { conteudo, acoes } = montarPainel({ pagina: 'servicos', titulo: 'Serviços' });
acoes.append(h('button', { type: 'button', class: 'btn btn-primario', onclick: () => modalServico() }, icone('mais'), 'Novo serviço'));
const area = h('div', { class: 'grade-cards' });
conteudo.append(h('p', { class: 'texto-suave' }, 'Serviços pausados não aparecem para as clientes, mas continuam no histórico.'), area);
carregar();

async function carregar() {
  try {
    const lista = await api.listarServicos({ incluirInativos: true });
    preencher(area, lista.map(s => h('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '10px', opacity: s.ativo ? '1' : '0.6' } },
      h('div', { style: { display: 'flex', gap: '12px' } },
        h('span', { class: `icone-bloco tom-${s.tom || 'rosa'}` }, icone(s.icone || 'estrela')),
        h('div', { style: { flex: '1', minWidth: '0' } },
          h('strong', {}, s.nome),
          h('div', { class: 'servico-chips', style: { display: 'flex', gap: '6px', marginTop: '6px', flexWrap: 'wrap' } },
            h('span', { class: 'chip' }, duracao(s.duracaoMinutos)), h('span', { class: 'chip chip-preco' }, moeda(s.preco)),
            h('span', { class: 'chip' }, s.categoria), s.ativo ? null : h('span', { class: 'chip status-cancelado' }, 'Pausado')))),
      s.descricao ? h('p', { class: 'texto-suave texto-pequeno' }, s.descricao) : null,
      h('div', { style: { display: 'flex', gap: '8px', marginTop: 'auto' } },
        h('button', { type: 'button', class: 'btn btn-secundario', onclick: () => modalServico(s) }, icone('lapis'), 'Editar'),
        h('button', { type: 'button', class: 'btn btn-fantasma', onclick: async () => {
          try { await api.alternarServico(s.id); toast(s.ativo ? 'Serviço pausado.' : 'Serviço reativado.'); carregar(); } catch (e) { tratarErro(e); }
        } }, s.ativo ? 'Pausar' : 'Reativar'))
    )));
  } catch (e) { tratarErro(e); }
}

function modalServico(s = null) {
  const fNome = campo({ id: 's-nome', rotulo: 'Nome do serviço', valor: s?.nome || '', atributos: { maxlength: 90 } });
  const fPreco = campo({ id: 's-preco', rotulo: 'Preço (R$)', tipo: 'number', valor: s?.preco ?? '', atributos: { step: '0.01', min: '0', inputmode: 'decimal' } });
  const fDur = campo({ id: 's-dur', rotulo: 'Duração (minutos)', tipo: 'number', valor: s?.duracaoMinutos ?? 60, atributos: { step: '5', min: '10' } });
  const fCat = campo({ id: 's-cat', rotulo: 'Categoria', valor: s?.categoria || '', atributos: { maxlength: 30, placeholder: 'Gel, Fibra, Mãos, Pés…' } });
  const fTom = campo({ id: 's-tom', rotulo: 'Cor do ícone', tipo: 'select', valor: s?.tom || 'rosa',
    opcoes: [{ valor: 'rosa', texto: 'Rosa' }, { valor: 'lilas', texto: 'Lilás' }, { valor: 'pessego', texto: 'Pêssego' }, { valor: 'menta', texto: 'Menta' }] });
  const fDesc = campo({ id: 's-desc', rotulo: 'Descrição (aparece em "Ver detalhes")', tipo: 'textarea', valor: s?.descricao || '', atributos: { maxlength: 600 } });
  const fInclui = campo({ id: 's-inclui', rotulo: 'O que está incluso (um por linha)', tipo: 'textarea', valor: (s?.inclui || []).join('\n') });
  abrirModal({
    titulo: s ? 'Editar serviço' : 'Novo serviço',
    conteudo: h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
      fNome, h('div', { class: 'grade-campos' }, fPreco, fDur), h('div', { class: 'grade-campos' }, fCat, fTom), fDesc, fInclui),
    acoes: [
      { texto: 'Cancelar' },
      { texto: 'Salvar', classe: 'btn-primario', aoClicar: async () => {
        try {
          await api.salvarServico({
            id: s?.id, nome: fNome.querySelector('input').value, preco: fPreco.querySelector('input').value,
            duracaoMinutos: fDur.querySelector('input').value, categoria: fCat.querySelector('input').value,
            tom: fTom.querySelector('select').value, descricao: fDesc.querySelector('textarea').value,
            inclui: fInclui.querySelector('textarea').value.split('\n')
          });
          toast('Serviço salvo.', 'sucesso'); carregar();
        } catch (e) { tratarErro(e); return false; }
      } }
    ]
  });
}
