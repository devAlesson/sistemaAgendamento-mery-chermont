// ==========================================================
// TELA: MENSAGENS AUTOMÁTICAS DO WHATSAPP
// A Mery edita os textos; o sistema troca {nome}, {data}... sozinho.
// SIMULADO: nenhuma mensagem sai de verdade na demonstração.
// ==========================================================
import * as api from '../../api/index.js';
import { h, preencher, icone, toast } from '../../utils/dom.js';
import { dataCompleta, hora, dataCurta, diaSemanaLongo } from '../../utils/formato.js';
import { preencherModelo, VARIAVEIS_DISPONIVEIS, TIPOS_MENSAGEM } from '../../regras/mensagens.js';
import { montarPainel, tratarErro } from './layout.js';

const { conteudo } = await montarPainel({ pagina: 'mensagens', titulo: 'Mensagens' });

const EXEMPLO = {
  nome: 'Juliana', servico: 'Unhas de fibra', profissional: 'Mery', data: 'sexta, 20 de novembro', hora: '15:00',
  endereco: '[Rua e número], Miritizal — Muaná, PA', mapa: 'maps.app.goo.gl/…', restante: 'R$ 129,49'
};

const areaAniversarios = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } });
const areaModelos = h('div', { class: 'grade-cards', style: { gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))' } });
const areaHistorico = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } });

conteudo.append(
  h('div', { class: 'aviso aviso-info' }, icone('whatsapp'),
    h('span', {}, 'Demonstração: as mensagens não são enviadas de verdade, elas aparecem no histórico abaixo. No sistema final, saem pelo WhatsApp oficial (API da Meta), e cada texto novo passa por uma aprovação rápida da Meta antes de ser usado.')),
  h('h2', {}, 'Aniversariantes da semana'), areaAniversarios,
  h('h2', {}, 'Textos das mensagens'), areaModelos,
  h('h2', {}, 'Últimas mensagens enviadas'), areaHistorico
);

carregar();

async function carregar() {
  try {
    const [aniversariantes, modelos, historico] = await Promise.all([
      api.aniversariantesProximos(7), api.obterModelos(), api.listarMensagensEnviadas()
    ]);
    desenharAniversarios(aniversariantes);
    preencher(areaModelos, Object.keys(TIPOS_MENSAGEM).map(tipo => cardModelo(tipo, modelos[tipo])));
    preencher(areaHistorico, historico.length
      ? historico.slice(0, 15).map(m => h('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
        h('div', { style: { display: 'flex', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' } },
          h('strong', {}, m.cliente), h('span', { class: 'chip' }, `${TIPOS_MENSAGEM[m.tipo]?.titulo || m.tipo} · ${dataCompleta(m.em)} ${hora(m.em)}`)),
        h('div', { class: 'previa-mensagem' }, m.texto)))
      : h('div', { class: 'vazio' }, 'Nenhuma mensagem enviada ainda. Faça um agendamento pela página da cliente para ver a confirmação chegar aqui.'));
  } catch (e) { tratarErro(e); }
}

function desenharAniversarios(lista) {
  preencher(areaAniversarios, lista.length ? lista.map(a => {
    let acao;
    if (!a.consentimento) acao = h('span', { class: 'chip status-cancelado' }, 'Não autorizou mensagens');
    else if (a.jaEnviada) acao = h('span', { class: 'chip status-confirmado' }, '✓ Enviada hoje');
    else if (a.emDias === 0) acao = h('button', { type: 'button', class: 'btn btn-primario', onclick: async (e) => {
      e.currentTarget.disabled = true;
      try { await api.enviarMensagemAniversario(a.id); toast('Mensagem de aniversário enviada (simulado).', 'sucesso'); carregar(); } catch (err) { tratarErro(err); }
    } }, icone('presente'), 'Enviar agora');
    else acao = h('span', { class: 'chip' }, `Sai automática ${diaSemanaLongo(new Date(a.data))}`);
    return h('div', { class: 'card', style: { display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' } },
      h('span', { class: 'icone-bloco tom-pessego' }, icone('presente')),
      h('div', { style: { flex: '1 1 160px' } }, h('strong', {}, a.nome),
        h('p', { class: 'texto-suave texto-pequeno' }, a.emDias === 0 ? 'Hoje!' : `${dataCurta(a.data)} · em ${a.emDias} dia${a.emDias > 1 ? 's' : ''}`)),
      acao);
  }) : h('div', { class: 'vazio' }, 'Nenhum aniversário nos próximos 7 dias.'));
}

function cardModelo(tipo, texto) {
  const info = TIPOS_MENSAGEM[tipo];
  const area = h('textarea', { id: 'm-' + tipo, maxlength: 700, 'aria-describedby': 'q-' + tipo });
  area.value = texto;
  const previa = h('div', { class: 'previa-mensagem', 'aria-live': 'polite' });
  const atualizarPrevia = () => { previa.textContent = preencherModelo(area.value, EXEMPLO); };
  area.addEventListener('input', atualizarPrevia);
  atualizarPrevia();

  const inserir = (chave) => {
    const ini = area.selectionStart ?? area.value.length;
    const fim = area.selectionEnd ?? area.value.length;
    area.value = area.value.slice(0, ini) + `{${chave}}` + area.value.slice(fim);
    area.focus();
    area.selectionStart = area.selectionEnd = ini + chave.length + 2;
    atualizarPrevia();
  };

  return h('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
    h('div', {}, h('h3', {}, info.titulo), h('p', { class: 'texto-suave texto-pequeno', id: 'q-' + tipo }, `Quando: ${info.quando}`)),
    h('div', { class: 'campo' }, h('label', { for: 'm-' + tipo, class: 'oculto-visualmente' }, `Texto: ${info.titulo}`), area),
    h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' }, 'aria-label': 'Inserir informação automática' },
      VARIAVEIS_DISPONIVEIS.map(v => h('button', { type: 'button', class: 'chip chip-variavel', title: v.descricao, onclick: () => inserir(v.chave) }, `+ ${v.chave}`))),
    h('span', { class: 'rotulo' }, 'Como a cliente vai ver:'),
    previa,
    h('button', { type: 'button', class: 'btn btn-primario', onclick: async () => {
      try { await api.salvarModelo(tipo, area.value); toast('Mensagem salva.', 'sucesso'); } catch (e) { tratarErro(e); }
    } }, 'Salvar texto')
  );
}
