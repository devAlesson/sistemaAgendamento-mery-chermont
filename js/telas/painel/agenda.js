// ==========================================================
// TELA: AGENDA DO DIA (página inicial do painel)
// ==========================================================
import * as api from '../../api/index.js';
import { h, preencher, icone, toast, abrirModal, campo, confirmar } from '../../utils/dom.js';
import { moeda, isoDia, diaParaData, dataPorExtenso, hora, duracao } from '../../utils/formato.js';
import { faltaPagar } from '../../regras/pagamento.js';
import { montarPainel, tratarErro, etiquetaStatus } from './layout.js';
import { urlAgendamento, copiarTexto } from '../../utils/compartilhar.js';

const { conteudo, acoes } = montarPainel({ pagina: 'agenda', titulo: 'Agenda', subtitulo: dataPorExtenso(new Date()) });

const parametros = new URLSearchParams(location.search);
let diaAtual = parametros.get('dia') && /^\d{4}-\d{2}-\d{2}$/.test(parametros.get('dia')) ? parametros.get('dia') : isoDia(new Date());

acoes.append(
  h('button', { type: 'button', class: 'btn btn-secundario', onclick: modalBloqueio }, icone('bloqueio'), 'Bloquear horário'),
  h('button', { type: 'button', class: 'btn btn-primario', onclick: modalNovoAgendamento }, icone('mais'), 'Novo agendamento')
);

const entradaDia = h('input', { type: 'date', class: 'entrada', 'aria-label': 'Escolher dia', value: diaAtual,
  onchange: (e) => { if (e.target.value) mudarDia(e.target.value); } });
const navegacao = h('div', { class: 'navegacao-dia' },
  h('button', { type: 'button', class: 'btn btn-secundario btn-icone', 'aria-label': 'Dia anterior', onclick: () => pularDias(-1) }, icone('voltar')),
  entradaDia,
  h('button', { type: 'button', class: 'btn btn-secundario btn-icone', 'aria-label': 'Próximo dia', onclick: () => pularDias(1) }, icone('direita')),
  h('button', { type: 'button', class: 'btn btn-fantasma', onclick: () => mudarDia(isoDia(new Date())) }, 'Hoje')
);
const tituloDia = h('h2', {});
const areaNumeros = h('div', { class: 'numeros' });
const areaAvisos = h('div', {});
const areaLista = h('div', { class: 'lista-agenda', 'aria-live': 'polite' });
// Atalho para copiar o link de agendamento sem sair da agenda
const botaoCopiarLink = h('button', { type: 'button', class: 'btn btn-primario', onclick: async () => {
  await copiarTexto(urlAgendamento());
  toast('Link copiado. É só colar na conversa com a cliente.', 'sucesso');
} }, icone('copiar'), 'Copiar link');
const atalhoLink = h('div', { class: 'atalho-link' },
  h('span', { class: 'icone-bloco tom-rosa' }, icone('compartilhar')),
  h('div', { class: 'atalho-link-texto' },
    h('strong', {}, 'Link de agendamento'),
    h('span', { class: 'texto-suave texto-pequeno' }, urlAgendamento())),
  h('div', { class: 'atalho-link-acoes' }, botaoCopiarLink, h('a', { class: 'btn btn-secundario', href: 'link.html' }, 'Mais opções')));

conteudo.append(atalhoLink, navegacao, areaNumeros, areaAvisos, tituloDia, areaLista);

carregar();

function pularDias(n) {
  const d = diaParaData(diaAtual);
  d.setDate(d.getDate() + n);
  mudarDia(isoDia(d));
}

function mudarDia(iso) {
  diaAtual = iso;
  entradaDia.value = iso;
  history.replaceState(null, '', `?dia=${iso}`);
  carregar();
}

async function carregar() {
  try {
    const [agendamentos, bloqueios, aniversariantes] = await Promise.all([
      api.listarAgendamentos({ deIso: diaAtual, ateIso: diaAtual }),
      api.listarBloqueios(),
      api.aniversariantesProximos(0)
    ]);
    const bloqueiosDoDia = bloqueios.filter(b => isoDia(b.inicio) === diaAtual);
    const ativos = agendamentos.filter(a => ['confirmado', 'concluido', 'pendente'].includes(a.status));
    const recebidoNoDia = agendamentos.reduce((s, a) => s + a.pagamentos.filter(p => isoDia(p.em) === diaAtual).reduce((t, p) => t + p.valor, 0), 0);
    const aReceber = agendamentos.filter(a => a.status === 'confirmado').reduce((s, a) => s + faltaPagar(a), 0);

    preencher(areaNumeros,
      numero('Atendimentos', ativos.length, `${agendamentos.filter(a => a.status === 'concluido').length} concluídos`),
      numero('A receber no dia', moeda(aReceber), 'restante dos confirmados'),
      numero('Recebido', moeda(recebidoNoDia), 'sinais e pagamentos do dia'),
      numero('Aguardando sinal', agendamentos.filter(a => a.status === 'pendente').length, 'Pix gerado, ainda não pago')
    );

    preencher(areaAvisos, diaAtual === isoDia(new Date()) && aniversariantes.length
      ? h('a', { class: 'aviso aviso-info', href: 'mensagens.html', style: { fontWeight: '600' } }, icone('presente'),
        h('span', {}, `Hoje é aniversário de ${aniversariantes.map(a => a.nome).join(', ')}. Ver mensagens →`))
      : '');

    tituloDia.textContent = dataPorExtenso(diaParaData(diaAtual));

    const itens = [
      ...agendamentos.map(a => ({ tipo: 'ag', inicio: new Date(a.inicio), dado: a })),
      ...bloqueiosDoDia.map(b => ({ tipo: 'bl', inicio: new Date(b.inicio), dado: b }))
    ].sort((x, y) => x.inicio - y.inicio);

    preencher(areaLista, itens.length
      ? itens.map(i => i.tipo === 'ag' ? itemAgendamento(i.dado) : itemBloqueio(i.dado))
      : h('div', { class: 'vazio' }, h('strong', {}, 'Nenhum atendimento nesse dia'), 'Use "Novo agendamento" para marcar alguém.'));
  } catch (e) { tratarErro(e); }
}

function numero(rotulo, valor, apoio) {
  return h('div', { class: 'numero' }, h('small', {}, rotulo), h('strong', {}, valor), h('span', {}, apoio));
}

function itemAgendamento(a) {
  const minutos = Math.round((new Date(a.fim) - new Date(a.inicio)) / 60000);
  let dinheiro;
  if (a.status === 'pendente') dinheiro = `Pix gerado · expira às ${hora(a.pixExpiraEm)}`;
  else if (['cancelado', 'faltou', 'expirado'].includes(a.status)) dinheiro = a.pagamentos.length ? `Sinal retido: ${moeda(a.sinal)}` : 'Sem pagamento';
  else if (a.faltaPagar > 0) dinheiro = `Pago ${moeda(a.total - a.faltaPagar)} · falta ${moeda(a.faltaPagar)}`;
  else dinheiro = `Pago ${moeda(a.total)}`;
  return h('a', { class: 'item-agenda', href: `atendimento.html?id=${encodeURIComponent(a.id)}` },
    h('div', { class: 'item-hora' }, h('strong', {}, hora(a.inicio)), h('small', {}, duracao(minutos))),
    h('span', { class: 'item-barra' }),
    h('div', { class: 'item-corpo' },
      h('div', { class: 'topo' }, h('strong', {}, a.cliente?.nome || '—'), etiquetaStatus(a.status)),
      h('span', { class: 'texto-suave texto-pequeno' }, a.servicos.map(s => s.nome).join(' + ')),
      h('span', { class: 'texto-pequeno', style: { color: '#6B4A55', fontWeight: '600' } }, dinheiro)
    )
  );
}

function itemBloqueio(b) {
  return h('div', { class: 'item-agenda item-bloqueio' },
    h('div', { class: 'item-hora' }, h('strong', {}, hora(b.inicio)), h('small', {}, `até ${hora(b.fim)}`)),
    h('div', { class: 'item-corpo' },
      h('strong', {}, 'Horário bloqueado'), h('span', { class: 'texto-suave texto-pequeno' }, b.motivo)),
    h('button', {
      type: 'button', class: 'btn btn-fantasma', 'aria-label': 'Remover bloqueio',
      onclick: async () => {
        if (!(await confirmar('Remover bloqueio', 'Esse horário volta a ficar disponível para as clientes.', 'Remover', true))) return;
        try { await api.removerBloqueio(b.id); toast('Bloqueio removido.'); carregar(); } catch (e) { tratarErro(e); }
      }
    }, icone('lixeira'))
  );
}

// ---------- Modal: bloquear horário ----------
function modalBloqueio() {
  const fDia = campo({ id: 'b-dia', rotulo: 'Dia', tipo: 'date', valor: diaAtual });
  const fIni = campo({ id: 'b-ini', rotulo: 'Das', tipo: 'time', valor: '12:00' });
  const fFim = campo({ id: 'b-fim', rotulo: 'Até', tipo: 'time', valor: '13:00' });
  const fMotivo = campo({ id: 'b-motivo', rotulo: 'Motivo (só você vê)', valor: '', atributos: { maxlength: 80, placeholder: 'Ex.: médico, almoço, folga' } });
  abrirModal({
    titulo: 'Bloquear horário',
    conteudo: h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
      h('p', { class: 'texto-suave texto-pequeno' }, 'As clientes não vão conseguir marcar nesse período.'),
      fDia, h('div', { class: 'grade-campos' }, fIni, fFim), fMotivo),
    acoes: [
      { texto: 'Cancelar' },
      { texto: 'Bloquear', classe: 'btn-primario', aoClicar: async () => {
        try {
          await api.criarBloqueio({
            isoDiaTexto: fDia.querySelector('input').value, inicioHora: fIni.querySelector('input').value,
            fimHora: fFim.querySelector('input').value, motivo: fMotivo.querySelector('input').value
          });
          toast('Horário bloqueado.', 'sucesso');
          mudarDia(fDia.querySelector('input').value);
        } catch (e) { tratarErro(e); return false; }
      } }
    ]
  });
}

// ---------- Modal: novo agendamento manual ----------
async function modalNovoAgendamento() {
  let clientes, servicos;
  try {
    [clientes, servicos] = await Promise.all([api.listarClientes(), api.listarServicos()]);
  } catch (e) { return tratarErro(e); }

  const fCliente = campo({ id: 'n-cliente', rotulo: 'Cliente', tipo: 'select',
    opcoes: [{ valor: '', texto: 'Escolha a cliente…' }, ...clientes.map(c => ({ valor: c.id, texto: c.nome + (c.restrita ? ' (com restrição)' : '') }))],
    dica: 'Cliente nova? Cadastre em Clientes primeiro.' });
  const marcados = new Set();
  const listaServicos = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
    servicos.map(s => {
      const caixa = h('input', { type: 'checkbox', id: 'n-s-' + s.id, onchange: (e) => {
        e.target.checked ? marcados.add(s.id) : marcados.delete(s.id); carregarHorarios();
      } });
      return h('label', { class: 'linha-check', for: 'n-s-' + s.id }, caixa, h('span', {}, `${s.nome} · ${duracao(s.duracaoMinutos)} · ${moeda(s.preco)}`));
    }));
  const fDia = campo({ id: 'n-dia', rotulo: 'Dia', tipo: 'date', valor: diaAtual });
  fDia.querySelector('input').addEventListener('change', carregarHorarios);
  const fHora = campo({ id: 'n-hora', rotulo: 'Horário', tipo: 'select', opcoes: [{ valor: '', texto: 'Escolha os serviços primeiro' }] });
  const sinalPago = h('input', { type: 'checkbox', id: 'n-sinal', checked: true });

  async function carregarHorarios() {
    const select = fHora.querySelector('select');
    if (!marcados.size) { select.replaceChildren(h('option', { value: '' }, 'Escolha os serviços primeiro')); return; }
    try {
      const lista = await api.listarHorariosDona({ isoDiaTexto: fDia.querySelector('input').value, servicoIds: [...marcados] });
      const livres = lista.filter(x => x.livre);
      select.replaceChildren(...(livres.length
        ? [h('option', { value: '' }, 'Escolha…'), ...livres.map(x => h('option', { value: x.hora }, x.hora))]
        : [h('option', { value: '' }, 'Sem horários livres nesse dia')]));
    } catch (e) { tratarErro(e); }
  }

  abrirModal({
    titulo: 'Novo agendamento',
    conteudo: h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
      fCliente, h('span', { class: 'rotulo' }, 'Serviços'), listaServicos,
      h('div', { class: 'grade-campos' }, fDia, fHora),
      h('label', { class: 'linha-check', for: 'n-sinal' }, sinalPago, h('span', {}, 'A cliente já pagou o sinal (Pix ou dinheiro)'))),
    acoes: [
      { texto: 'Cancelar' },
      { texto: 'Agendar', classe: 'btn-primario', aoClicar: async () => {
        try {
          const a = await api.criarAgendamentoManual({
            clienteId: fCliente.querySelector('select').value, servicoIds: [...marcados],
            isoDiaTexto: fDia.querySelector('input').value, horaTexto: fHora.querySelector('select').value,
            sinalPago: sinalPago.checked
          });
          toast('Agendamento criado. Confirmação enviada no WhatsApp (simulado).', 'sucesso');
          mudarDia(isoDia(a.inicio));
        } catch (e) { tratarErro(e); return false; }
      } }
    ]
  });
}
