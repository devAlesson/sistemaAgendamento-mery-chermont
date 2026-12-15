// ==========================================================
// TELA: RESTRIÇÕES DE AGENDAMENTO
// Cliente com restrição vê a agenda como "lotada", sem saber do bloqueio.
// O motivo é obrigatório e fica registrado (proteção para a dona).
// ==========================================================
import * as api from '../../api/index.js';
import { h, preencher, icone, toast, abrirModal, campo, confirmar } from '../../utils/dom.js';
import { telefone, dataCompleta } from '../../utils/formato.js';
import { montarPainel, tratarErro } from './layout.js';

const { conteudo, acoes } = await montarPainel({ pagina: 'restricoes', titulo: 'Restrições' });
acoes.append(h('button', { type: 'button', class: 'btn btn-primario', onclick: modalAdicionar }, icone('mais'), 'Adicionar restrição'));

const areaLista = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } });
conteudo.append(
  h('div', { class: 'aviso aviso-info' }, icone('info'),
    h('div', {},
      h('strong', {}, 'Como funciona'),
      h('p', {}, 'Quem está nesta lista vê todos os dias e horários como indisponíveis, igual a uma agenda lotada. Ela não recebe nenhum aviso. Você ainda pode agendar essa cliente manualmente pela Agenda.'))),
  h('div', { class: 'aviso aviso-atencao' }, icone('escudo'),
    h('div', {},
      h('strong', {}, 'Use com motivo real'),
      h('p', {}, 'Recusar atendimento sem justificativa pode ser considerado prática abusiva (Código de Defesa do Consumidor). Registre sempre um motivo concreto, como faltas ou desrespeito. Nunca restrinja por características pessoais.'))),
  h('h2', {}, 'Clientes com restrição'),
  areaLista
);

carregar();

async function carregar() {
  try {
    const restritas = (await api.listarClientes()).filter(c => c.restrita);
    preencher(areaLista, restritas.length
      ? restritas.map(c => h('div', { class: 'card', style: { display: 'flex', gap: '14px', alignItems: 'flex-start', flexWrap: 'wrap' } },
        h('span', { class: 'icone-bloco', style: { background: 'var(--status-cancelado-fundo)', color: 'var(--status-cancelado-texto)' } }, icone('bloqueio')),
        h('div', { style: { flex: '1 1 220px', minWidth: '0' } },
          h('strong', {}, c.nome),
          h('p', { class: 'texto-suave texto-pequeno' }, `${telefone(c.telefone)} · desde ${c.restricaoEm ? dataCompleta(c.restricaoEm) : '—'}`),
          h('p', { class: 'texto-pequeno', style: { marginTop: '6px' } }, h('strong', {}, 'Motivo: '), c.restricaoMotivo)),
        h('button', { type: 'button', class: 'btn btn-secundario', onclick: async () => {
          if (!(await confirmar('Remover restrição', `${c.nome} volta a ver os horários livres normalmente.`, 'Remover'))) return;
          try { await api.definirRestricao(c.id, { restrita: false }); toast('Restrição removida.', 'sucesso'); carregar(); } catch (e) { tratarErro(e); }
        } }, 'Remover restrição')))
      : h('div', { class: 'vazio' }, h('strong', {}, 'Nenhuma cliente com restrição'), 'Que bom!'));
  } catch (e) { tratarErro(e); }
}

async function modalAdicionar() {
  let clientes;
  try { clientes = (await api.listarClientes()).filter(c => !c.restrita); } catch (e) { return tratarErro(e); }
  const fCliente = campo({ id: 'r-cliente', rotulo: 'Cliente', tipo: 'select',
    opcoes: [{ valor: '', texto: 'Escolha a cliente…' }, ...clientes.map(c => ({ valor: c.id, texto: `${c.nome} · ${telefone(c.telefone)}` }))] });
  const fMotivo = campo({ id: 'r-motivo', rotulo: 'Motivo (obrigatório, só você vê)', tipo: 'textarea',
    atributos: { maxlength: 300, placeholder: 'Ex.: faltou 3 vezes sem avisar (datas)' } });
  abrirModal({
    titulo: 'Adicionar restrição',
    conteudo: h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } }, fCliente, fMotivo),
    acoes: [
      { texto: 'Cancelar' },
      { texto: 'Restringir', classe: 'btn-primario', aoClicar: async () => {
        const id = fCliente.querySelector('select').value;
        if (!id) { toast('Escolha a cliente.', 'erro'); return false; }
        try {
          await api.definirRestricao(id, { restrita: true, motivo: fMotivo.querySelector('textarea').value });
          toast('Restrição registrada.', 'sucesso');
          carregar();
        } catch (e) { tratarErro(e); return false; }
      } }
    ]
  });
}
