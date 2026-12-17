// ==========================================================
// TELA: CLIENTES — lista, busca, ficha e cadastro.
// ==========================================================
import * as api from '../../api/index.js';
import { h, preencher, icone, toast, abrirModal, campo } from '../../utils/dom.js';
import { moeda, telefone, dataCompleta, iniciais, hora, aplicarMascaraTelefone } from '../../utils/formato.js';
import { montarPainel, tratarErro, etiquetaStatus } from './layout.js';

const { conteudo, acoes } = await montarPainel({ pagina: 'clientes', titulo: 'Clientes' });
acoes.append(h('button', { type: 'button', class: 'btn btn-primario', onclick: () => modalCliente() }, icone('mais'), 'Nova cliente'));

const busca = h('input', { type: 'search', class: 'entrada', placeholder: 'Buscar por nome ou WhatsApp', 'aria-label': 'Buscar cliente' });
let espera;
busca.addEventListener('input', () => { clearTimeout(espera); espera = setTimeout(carregar, 250); });
const areaLista = h('div', {});
conteudo.append(h('div', { style: { maxWidth: '420px' } }, busca), areaLista);

carregar();
const idInicial = new URLSearchParams(location.search).get('id');
if (idInicial) abrirFicha(idInicial);

async function carregar() {
  try {
    const lista = await api.listarClientes({ busca: busca.value });
    preencher(areaLista, lista.length
      ? h('div', { class: 'tabela-caixa' }, h('table', { class: 'tabela' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Cliente'), h('th', {}, 'WhatsApp'), h('th', {}, 'Visitas'), h('th', {}, 'Última visita'), h('th', {}, ''))),
        h('tbody', {}, lista.map(c => h('tr', {},
          h('td', {}, h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } },
            h('span', { class: 'icone-bloco tom-rosa', style: { width: '36px', height: '36px', borderRadius: '50%', fontSize: '13px', fontWeight: '800' } }, iniciais(c.nome)),
            h('div', {}, h('strong', {}, c.nome),
              c.restrita ? h('div', {}, h('span', { class: 'chip status-cancelado' }, 'Com restrição')) : null,
              c.pendente > 0 ? h('div', {}, h('span', { class: 'chip status-pendente' }, `Deve ${moeda(c.pendente)}`)) : null))),
          h('td', {}, telefone(c.telefone)),
          h('td', {}, `${c.visitas}${c.faltas ? ` · ${c.faltas} falta${c.faltas > 1 ? 's' : ''}` : ''}`),
          h('td', {}, c.ultimaVisita ? dataCompleta(c.ultimaVisita) : '—'),
          h('td', { style: { textAlign: 'right' } }, h('button', { type: 'button', class: 'btn btn-secundario', onclick: () => abrirFicha(c.id) }, 'Ver ficha'))
        )))))
      : h('div', { class: 'vazio' }, h('strong', {}, 'Nenhuma cliente encontrada'), 'Confira a busca ou cadastre uma nova.'));
  } catch (e) { tratarErro(e); }
}

async function abrirFicha(id) {
  let c;
  try { c = await api.obterCliente(id); } catch (e) { return tratarErro(e); }
  abrirModal({
    titulo: c.nome,
    conteudo: h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
      h('div', { class: 'numeros' },
        h('div', { class: 'numero' }, h('small', {}, 'Visitas'), h('strong', {}, c.historico.filter(a => a.status === 'concluido').length)),
        h('div', { class: 'numero' }, h('small', {}, 'Total pago'), h('strong', {}, moeda(c.gasto)))),
      h('div', { class: 'card card-borda' },
        h('div', { class: 'linha-info' }, h('span', {}, 'WhatsApp'), h('span', {}, telefone(c.telefone))),
        h('div', { class: 'linha-info' }, h('span', {}, 'Aniversário'), h('span', {}, c.nascimento ? c.nascimento.split('-').reverse().slice(0, 2).join('/') : '—')),
        h('div', { class: 'linha-info' }, h('span', {}, 'Aceita mensagens'), h('span', {}, c.consentimentoMensagens ? 'Sim' : 'Não')),
        h('div', { class: 'linha-info' }, h('span', {}, 'Observações'), h('span', {}, c.observacoes || '—'))),
      c.pendente > 0 ? h('div', { class: 'aviso aviso-atencao' }, icone('dinheiro'),
        h('div', {}, h('strong', {}, `Pendente: ${moeda(c.pendente)}`),
          c.pendencias.map(x => h('p', { class: 'texto-pequeno' }, `${dataCompleta(x.data)} · ${x.descricao} · ${moeda(x.valor)}`)),
          h('a', { href: 'pendencias.html' }, 'Receber em Pendências'))) : null,
      c.restrita ? h('div', { class: 'aviso aviso-atencao' }, icone('bloqueio'),
        h('div', {}, h('strong', {}, 'Cliente com restrição'), h('p', {}, c.restricaoMotivo), h('a', { href: 'restricoes.html' }, 'Gerenciar restrições'))) : null,
      h('h3', {}, 'Histórico'),
      c.historico.length ? c.historico.slice(0, 8).map(a => h('a', { class: 'linha-info', href: `atendimento.html?id=${encodeURIComponent(a.id)}`, style: { fontWeight: '400', color: 'var(--cor-texto)' } },
        h('span', {}, `${dataCompleta(a.inicio)} ${hora(a.inicio)} · ${a.servicos.map(s => s.nome).join(' + ')}`), etiquetaStatus(a.status)))
        : h('p', { class: 'texto-suave texto-pequeno' }, 'Nenhum atendimento ainda.')
    ),
    acoes: [{ texto: 'Editar dados', classe: 'btn-primario', aoClicar: () => { setTimeout(() => modalCliente(c), 0); } }]
  });
}

function modalCliente(c = null) {
  const fNome = campo({ id: 'c-nome', rotulo: 'Nome completo', valor: c?.nome || '', atributos: { maxlength: 80 } });
  const fTel = campo({ id: 'c-tel', rotulo: 'WhatsApp', tipo: 'tel', valor: c ? telefone(c.telefone) : '', atributos: { inputmode: 'numeric' } });
  aplicarMascaraTelefone(fTel.querySelector('input'));
  const fNasc = campo({ id: 'c-nasc', rotulo: 'Nascimento', tipo: 'date', valor: c?.nascimento || '' });
  const fObs = campo({ id: 'c-obs', rotulo: 'Observações (só você vê)', tipo: 'textarea', valor: c?.observacoes || '', atributos: { maxlength: 500, placeholder: 'Ex.: formato preferido, cores, cuidados' } });
  const consentimento = h('input', { type: 'checkbox', id: 'c-consent', checked: true });
  abrirModal({
    titulo: c ? 'Editar cliente' : 'Nova cliente',
    conteudo: h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
      fNome, h('div', { class: 'grade-campos' }, fTel, fNasc), fObs,
      c ? null : h('label', { class: 'linha-check', for: 'c-consent' }, consentimento, h('span', {}, 'A cliente autorizou receber mensagens no WhatsApp'))),
    acoes: [
      { texto: 'Cancelar' },
      { texto: 'Salvar', classe: 'btn-primario', aoClicar: async () => {
        try {
          await api.salvarCliente({
            id: c?.id, nome: fNome.querySelector('input').value, telefone: fTel.querySelector('input').value,
            nascimento: fNasc.querySelector('input').value, observacoes: fObs.querySelector('textarea').value,
            consentimentoMensagens: consentimento.checked
          });
          toast('Cliente salva.', 'sucesso');
          carregar();
        } catch (e) { tratarErro(e); return false; }
      } }
    ]
  });
}
