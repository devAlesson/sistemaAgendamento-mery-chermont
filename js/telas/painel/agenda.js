// ==========================================================
// TELA: AGENDA (página inicial do painel)
// - Dona: vê a agenda de todas e pode filtrar por profissional.
// - Profissional: vê só a própria agenda.
// ==========================================================
import * as api from '../../api/index.js';
import { h, preencher, icone, toast, abrirModal, campo, confirmar } from '../../utils/dom.js';
import { moeda, isoDia, diaParaData, dataPorExtenso, hora, duracao, primeiroNome, aplicarMascaraTelefone } from '../../utils/formato.js';
import { precoServico } from '../../regras/pagamento.js';
import { faltaPagar } from '../../regras/pagamento.js';
import { montarPainel, tratarErro, etiquetaStatus, avatar } from './layout.js';
import { urlAgendamento, copiarTexto } from '../../utils/compartilhar.js';

const { conteudo, acoes, usuario } = await montarPainel({ pagina: 'agenda', titulo: 'Agenda', subtitulo: dataPorExtenso(new Date()) });

const parametros = new URLSearchParams(location.search);
let diaAtual = /^\d{4}-\d{2}-\d{2}$/.test(parametros.get('dia') || '') ? parametros.get('dia') : isoDia(new Date());
let filtroProfissional = usuario.ehDona ? (parametros.get('prof') || '') : usuario.id;
let profissionais = [];

acoes.append(
  h('button', { type: 'button', class: 'btn btn-secundario', onclick: modalBloqueio }, icone('bloqueio'), 'Bloquear horário'),
  h('button', { type: 'button', class: 'btn btn-primario', onclick: modalEncaixe }, icone('mais'), 'Encaixe')
);

// Atalho para copiar o link de agendamento (só a dona divulga o link)
const atalhoLink = usuario.ehDona ? h('div', { class: 'atalho-link' },
  h('span', { class: 'icone-bloco tom-rosa' }, icone('compartilhar')),
  h('div', { class: 'atalho-link-texto' },
    h('strong', {}, 'Link de agendamento'),
    h('span', { class: 'texto-suave texto-pequeno' }, urlAgendamento())),
  h('div', { class: 'atalho-link-acoes' },
    h('button', { type: 'button', class: 'btn btn-primario', onclick: async () => {
      await copiarTexto(urlAgendamento());
      toast('Link copiado. É só colar na conversa com a cliente.', 'sucesso');
    } }, icone('copiar'), 'Copiar link'),
    h('a', { class: 'btn btn-secundario', href: 'link.html' }, 'Mais opções'))) : null;

const entradaDia = h('input', { type: 'date', class: 'entrada', 'aria-label': 'Escolher dia', value: diaAtual,
  onchange: (e) => { if (e.target.value) mudarDia(e.target.value); } });
const navegacao = h('div', { class: 'navegacao-dia' },
  h('button', { type: 'button', class: 'btn btn-secundario btn-icone', 'aria-label': 'Dia anterior', onclick: () => pularDias(-1) }, icone('voltar')),
  entradaDia,
  h('button', { type: 'button', class: 'btn btn-secundario btn-icone', 'aria-label': 'Próximo dia', onclick: () => pularDias(1) }, icone('direita')),
  h('button', { type: 'button', class: 'btn btn-fantasma', onclick: () => mudarDia(isoDia(new Date())) }, 'Hoje')
);
const areaFiltro = h('div', {});
const tituloDia = h('h2', {});
const areaNumeros = h('div', { class: 'numeros' });
const areaAvisos = h('div', {});
const areaLista = h('div', { class: 'lista-agenda', 'aria-live': 'polite' });
conteudo.append(...[atalhoLink, navegacao, areaFiltro, areaNumeros, areaAvisos, tituloDia, areaLista].filter(Boolean));

iniciar();

async function iniciar() {
  try { profissionais = await api.listarProfissionais(); } catch (e) { return tratarErro(e); }
  desenharFiltro();
  carregar();
}

function desenharFiltro() {
  if (!usuario.ehDona || profissionais.length < 2) return;
  const opcoes = [{ id: '', nome: 'Todas' }, ...profissionais];
  preencher(areaFiltro, h('div', { class: 'pilulas', role: 'group', 'aria-label': 'Filtrar por profissional' },
    opcoes.map(p => h('button', {
      type: 'button', class: 'pilula pilula-pessoa', 'aria-pressed': String(filtroProfissional === p.id),
      onclick: () => { filtroProfissional = p.id; atualizarEndereco(); desenharFiltro(); carregar(); }
    }, p.id ? avatar(p, 26) : null, p.id ? primeiroNome(p.nome) : p.nome))));
}

function pularDias(n) {
  const d = diaParaData(diaAtual);
  d.setDate(d.getDate() + n);
  mudarDia(isoDia(d));
}

function mudarDia(iso) {
  diaAtual = iso;
  entradaDia.value = iso;
  atualizarEndereco();
  carregar();
}

function atualizarEndereco() {
  const q = new URLSearchParams({ dia: diaAtual });
  if (usuario.ehDona && filtroProfissional) q.set('prof', filtroProfissional);
  history.replaceState(null, '', `?${q}`);
}

async function carregar() {
  try {
    const [agendamentos, bloqueios, aniversariantes] = await Promise.all([
      api.listarAgendamentos({ deIso: diaAtual, ateIso: diaAtual, profissionalId: filtroProfissional || null }),
      api.listarBloqueios(),
      usuario.ehDona ? api.aniversariantesProximos(0) : Promise.resolve([])
    ]);
    const bloqueiosDoDia = bloqueios.filter(b => isoDia(b.inicio) === diaAtual)
      .filter(b => !filtroProfissional || !b.profissionalId || b.profissionalId === filtroProfissional);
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
      : h('div', { class: 'vazio' }, h('strong', {}, 'Nenhum atendimento nesse dia'), 'Use "Encaixe" para colocar alguém.'));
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
  const mostrarQuem = usuario.ehDona && !filtroProfissional && profissionais.length > 1 && a.profissional;
  return h('a', { class: 'item-agenda', href: `atendimento.html?id=${encodeURIComponent(a.id)}` },
    h('div', { class: 'item-hora' }, h('strong', {}, hora(a.inicio)), h('small', {}, duracao(minutos))),
    h('span', { class: 'item-barra' }),
    h('div', { class: 'item-corpo' },
      h('div', { class: 'topo' }, h('strong', {}, a.cliente?.nome || '—'), etiquetaStatus(a.status)),
      h('span', { class: 'texto-suave texto-pequeno' }, a.servicos.map(s => s.nome).join(' + ')),
      h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' } },
        mostrarQuem ? h('span', { class: 'chip chip-pessoa' }, avatar(a.profissional, 18), primeiroNome(a.profissional.nome)) : null,
        a.origem === 'encaixe' ? h('span', { class: 'chip' }, 'Encaixe') : null,
        h('span', { class: 'texto-pequeno', style: { color: '#6B4A55', fontWeight: '600' } }, dinheiro))
    )
  );
}

function itemBloqueio(b) {
  return h('div', { class: 'item-agenda item-bloqueio' },
    h('div', { class: 'item-hora' }, h('strong', {}, hora(b.inicio)), h('small', {}, `até ${hora(b.fim)}`)),
    h('div', { class: 'item-corpo' },
      h('strong', {}, 'Horário bloqueado'),
      h('span', { class: 'texto-suave texto-pequeno' }, usuario.ehDona ? `${b.motivo} · ${b.profissional}` : b.motivo)),
    (usuario.ehDona || b.profissionalId === usuario.id) ? h('button', {
      type: 'button', class: 'btn btn-fantasma', 'aria-label': 'Remover bloqueio',
      onclick: async () => {
        if (!(await confirmar('Remover bloqueio', 'Esse horário volta a ficar disponível para as clientes.', 'Remover', true))) return;
        try { await api.removerBloqueio(b.id); toast('Bloqueio removido.'); carregar(); } catch (e) { tratarErro(e); }
      }
    }, icone('lixeira')) : null
  );
}

/** Select de profissional (só aparece para a dona) */
function campoProfissional(id, { incluirStudio = false } = {}) {
  if (!usuario.ehDona) return null;
  const opcoes = [
    ...(incluirStudio ? [{ valor: '', texto: 'Studio todo (todas as profissionais)' }] : []),
    ...profissionais.map(p => ({ valor: p.id, texto: p.nome }))
  ];
  return campo({ id, rotulo: 'Profissional', tipo: 'select', opcoes, valor: filtroProfissional || (incluirStudio ? '' : usuario.id) });
}

// ---------- Modal: bloquear horário ----------
function modalBloqueio() {
  const fDia = campo({ id: 'b-dia', rotulo: 'Dia', tipo: 'date', valor: diaAtual });
  const fIni = campo({ id: 'b-ini', rotulo: 'Das', tipo: 'time', valor: '12:00' });
  const fFim = campo({ id: 'b-fim', rotulo: 'Até', tipo: 'time', valor: '13:00' });
  const fMotivo = campo({ id: 'b-motivo', rotulo: 'Motivo (só o studio vê)', valor: '', atributos: { maxlength: 80, placeholder: 'Ex.: médico, folga' } });
  const fProf = campoProfissional('b-prof', { incluirStudio: true });
  abrirModal({
    titulo: 'Bloquear horário',
    conteudo: h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
      h('p', { class: 'texto-suave texto-pequeno' }, 'As clientes não vão conseguir marcar nesse período.'),
      fProf, fDia, h('div', { class: 'grade-campos' }, fIni, fFim), fMotivo),
    acoes: [
      { texto: 'Cancelar' },
      { texto: 'Bloquear', classe: 'btn-primario', aoClicar: async () => {
        try {
          await api.criarBloqueio({
            isoDiaTexto: fDia.querySelector('input').value, inicioHora: fIni.querySelector('input').value,
            fimHora: fFim.querySelector('input').value, motivo: fMotivo.querySelector('input').value,
            profissionalId: fProf ? fProf.querySelector('select').value : null
          });
          toast('Horário bloqueado.', 'sucesso');
          mudarDia(fDia.querySelector('input').value);
        } catch (e) { tratarErro(e); return false; }
      } }
    ]
  });
}

// ---------- Modal: encaixe ----------
// Encaixe = coloca a cliente no horário que quiser, SEM sinal.
// Ela paga tudo no fechamento do atendimento.
async function modalEncaixe() {
  let clientes, servicos;
  try {
    [clientes, servicos] = await Promise.all([api.listarClientesParaEncaixe(), api.listarServicos()]);
  } catch (e) { return tratarErro(e); }

  // Cliente: escolher da lista ou digitar uma nova
  const fCliente = campo({ id: 'e-cliente', rotulo: 'Cliente', tipo: 'select',
    opcoes: [{ valor: '', texto: 'Escolha a cliente…' }, { valor: '__nova', texto: '+ Cliente nova (digitar o nome)' }, ...clientes.map(c => ({ valor: c.id, texto: c.nome }))] });
  const fNome = campo({ id: 'e-nome', rotulo: 'Nome da cliente nova', atributos: { maxlength: 80 } });
  const fTel = campo({ id: 'e-tel', rotulo: 'WhatsApp (opcional)', tipo: 'tel', atributos: { inputmode: 'numeric', placeholder: '(91) 98888-7777' } });
  aplicarMascaraTelefone(fTel.querySelector('input'));
  const novaCliente = h('div', { class: 'grade-campos', hidden: true }, fNome, fTel);
  fCliente.querySelector('select').addEventListener('change', (e) => { novaCliente.hidden = e.target.value !== '__nova'; });

  const fProf = campoProfissional('e-prof');
  const listaServicos = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } });
  const marcados = new Set();
  const desenharServicos = () => {
    const profId = fProf ? fProf.querySelector('select').value : usuario.id;
    const prof = profissionais.find(p => p.id === profId);
    const disponiveis = servicos.filter(s => prof?.servicoIds.includes(s.id));
    [...marcados].forEach(id => { if (!disponiveis.some(s => s.id === id)) marcados.delete(id); });
    preencher(listaServicos, disponiveis.map(s => {
      const caixa = h('input', { type: 'checkbox', id: 'e-s-' + s.id, checked: marcados.has(s.id),
        onchange: (e) => { e.target.checked ? marcados.add(s.id) : marcados.delete(s.id); } });
      return h('label', { class: 'linha-check', for: 'e-s-' + s.id }, caixa, h('span', {}, `${s.nome} · ${duracao(s.duracaoMinutos)} · ${moeda(precoServico(s, prof))}`));
    }));
  };
  if (fProf) fProf.querySelector('select').addEventListener('change', desenharServicos);
  desenharServicos();

  const agora = new Date();
  const horaSugerida = `${String(Math.min(agora.getHours() + 1, 20)).padStart(2, '0')}:00`;
  const fDia = campo({ id: 'e-dia', rotulo: 'Dia', tipo: 'date', valor: diaAtual });
  const fHora = campo({ id: 'e-hora', rotulo: 'Hora', tipo: 'time', valor: horaSugerida });

  const montarDados = () => {
    const sel = fCliente.querySelector('select').value;
    return {
      clienteId: sel && sel !== '__nova' ? sel : null,
      novaCliente: sel === '__nova' ? { nome: fNome.querySelector('input').value, telefone: fTel.querySelector('input').value } : null,
      servicoIds: [...marcados],
      profissionalId: fProf ? fProf.querySelector('select').value : usuario.id,
      isoDiaTexto: fDia.querySelector('input').value,
      horaTexto: fHora.querySelector('input').value
    };
  };
  const concluir = (a) => {
    toast('Encaixe feito. A cliente paga tudo no fechamento.', 'sucesso');
    mudarDia(isoDia(a.inicio));
  };

  abrirModal({
    titulo: 'Encaixe',
    conteudo: h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
      h('div', { class: 'aviso aviso-info' }, icone('info'), h('span', {}, 'Sem sinal de 30%: a cliente paga o valor todo quando o atendimento for fechado.')),
      fCliente, novaCliente, fProf,
      h('span', { class: 'rotulo' }, 'Serviços'), listaServicos,
      h('div', { class: 'grade-campos' }, fDia, fHora)),
    acoes: [
      { texto: 'Cancelar' },
      { texto: 'Encaixar', classe: 'btn-primario', aoClicar: async () => {
        const dados = montarDados();
        try {
          concluir(await api.criarEncaixe(dados));
        } catch (e) {
          if (e.codigo !== 'conflito') { tratarErro(e); return false; }
          // Horário com conflito: pergunta antes de apertar a agenda
          const ok = await confirmar('Encaixar mesmo assim?', e.message, 'Encaixar mesmo assim');
          if (!ok) return false;
          try { concluir(await api.criarEncaixe({ ...dados, forcar: true })); } catch (e2) { tratarErro(e2); return false; }
        }
      } }
    ]
  });
}
