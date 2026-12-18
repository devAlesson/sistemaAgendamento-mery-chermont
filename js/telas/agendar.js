// ==========================================================
// TELA: FLUXO DE AGENDAMENTO DA CLIENTE
//
// Etapas:  identificar -> (cadastro) -> horario -> pagamento -> confirmado
// Cada etapa é uma função que desenha a tela. O objeto "estado"
// guarda tudo que a cliente já escolheu.
// ==========================================================
import * as api from '../api/index.js';
import { h, preencher, icone, toast, mostrarErroCampo, campo, avatarPessoa } from '../utils/dom.js';
import { moeda, duracao, isoDia, diaSemanaCurto, dataPorExtenso, hora, aplicarMascaraTelefone, primeiroNome, telefone } from '../utils/formato.js';
import { validarTelefone, validarNome, validarNascimento } from '../utils/validacao.js';
import { totalServicos, duracaoServicos, calcularSinal, precoServico } from '../regras/pagamento.js';
import { proximosDias, fazTodosOsServicos } from '../regras/agenda.js';
import { mostrarFaixaDemo } from '../utils/demo.js';
import { lerSelecao, limparSelecao } from './selecao.js';

const app = document.getElementById('app');

const estado = {
  etapa: 'identificar',
  config: null,
  servicos: [],          // serviços escolhidos (objetos completos)
  profissionais: [],     // profissionais ativas (só dados públicos)
  profissionalId: null,  // com quem a cliente vai agendar
  telefone: '',
  codigoEnviado: false,
  cliente: null,         // { nome, cadastrada }
  diaEscolhido: null,
  horaEscolhida: null,
  reserva: null,         // { agendamento, pix }
  cronometro: null
};

iniciar();

async function iniciar() {
  mostrarFaixaDemo();
  const pagina = await api.obterPaginaPublica();
  estado.config = pagina.config;
  const ids = lerSelecao();
  estado.servicos = pagina.servicos.filter(s => ids.includes(s.id));
  estado.profissionais = pagina.profissionais;
  if (!estado.servicos.length) {
    preencher(app, topo('Agendar', 'index.html'),
      h('div', { class: 'secao' }, h('div', { class: 'vazio' },
        h('strong', {}, 'Nenhum serviço escolhido'),
        'Volte e escolha o que você quer fazer.',
        h('div', { style: { marginTop: '14px' } }, h('a', { class: 'btn btn-primario', href: 'index.html' }, 'Ver serviços')))));
    return;
  }
  const atual = await api.obterClienteAtual();
  if (atual) {
    estado.telefone = atual.telefone;
    estado.cliente = { nome: atual.nome, cadastrada: atual.cadastrada };
    irPara(atual.cadastrada ? 'horario' : 'cadastro');
  } else {
    irPara('identificar');
  }
}

function irPara(etapa) {
  estado.etapa = etapa;
  if (estado.cronometro) { clearInterval(estado.cronometro); estado.cronometro = null; }
  const telas = { identificar: telaIdentificar, cadastro: telaCadastro, horario: telaHorario, pagamento: telaPagamento, confirmado: telaConfirmado };
  telas[etapa]();
  window.scrollTo({ top: 0 });
  const titulo = app.querySelector('h1');
  if (titulo) { titulo.setAttribute('tabindex', '-1'); titulo.focus({ preventScroll: true }); }
}

// ---------- Peças comuns ----------
function topo(titulo, voltarPara) {
  const voltar = typeof voltarPara === 'string'
    ? h('a', { class: 'btn btn-secundario btn-icone', href: voltarPara, 'aria-label': 'Voltar' }, icone('voltar'))
    : voltarPara ? h('button', { type: 'button', class: 'btn btn-secundario btn-icone', 'aria-label': 'Voltar', onclick: voltarPara }, icone('voltar')) : null;
  return h('div', { class: 'topo-fluxo' }, voltar, h('h1', {}, titulo));
}

function passos(atual) {
  return h('div', { class: 'passos', 'aria-label': `Etapa ${atual} de 4` },
    [1, 2, 3, 4].map(n => h('span', { class: n <= atual ? 'feito' : '' })));
}

/** Profissional escolhida (o preço pode mudar conforme quem atende) */
function profissionalEscolhida() {
  return estado.profissionais?.find(p => p.id === estado.profissionalId) || null;
}

function resumoServicos() {
  const prof = profissionalEscolhida();
  const total = totalServicos(estado.servicos, prof);
  return h('div', { class: 'card' },
    h('div', { class: 'card-titulo' }, h('h2', {}, 'Seus serviços'), h('a', { href: 'index.html', class: 'texto-pequeno' }, 'Alterar')),
    h('div', { class: 'resumo-servicos' },
      estado.servicos.map(s => h('div', { class: 'linha-info' }, h('span', {}, s.nome), h('span', {}, moeda(precoServico(s, prof)))))),
    h('hr', { class: 'divisor' }),
    h('div', { class: 'linha-info' }, h('span', {}, `Total · ${duracao(duracaoServicos(estado.servicos))}`), h('span', {}, moeda(total)))
  );
}

// ---------- Etapa 1: confirmar o WhatsApp ----------
function telaIdentificar() {
  const campoTel = campo({ id: 'telefone', rotulo: 'Seu WhatsApp', tipo: 'tel', valor: estado.telefone ? telefone(estado.telefone) : '',
    atributos: { inputmode: 'numeric', autocomplete: 'tel', placeholder: '(91) 98888-7777' } });
  const entradaTel = campoTel.querySelector('input');
  aplicarMascaraTelefone(entradaTel);

  const campoCodigo = campo({ id: 'codigo', rotulo: 'Código de 6 dígitos', tipo: 'text',
    atributos: { inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 6, class: 'codigo-entrada' } });
  const areaCodigo = h('div', { hidden: !estado.codigoEnviado, style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
    h('div', { class: 'aviso aviso-sucesso' }, icone('whatsapp'), h('span', { id: 'aviso-codigo' }, 'Enviamos um código para o seu WhatsApp.')),
    campoCodigo
  );

  const botao = h('button', { type: 'submit', class: 'btn btn-primario btn-grande btn-bloco' }, estado.codigoEnviado ? 'Confirmar código' : 'Receber código');
  const reenviar = h('button', { type: 'button', class: 'btn btn-fantasma', hidden: !estado.codigoEnviado, onclick: () => enviarCodigo(true) }, 'Reenviar código');

  async function enviarCodigo(reenvio = false) {
    const erro = validarTelefone(entradaTel.value);
    if (erro) return mostrarErroCampo(campoTel, erro);
    botao.disabled = true;
    try {
      const r = await api.enviarCodigoWhatsApp(entradaTel.value);
      estado.telefone = entradaTel.value;
      estado.codigoEnviado = true;
      areaCodigo.hidden = false; reenviar.hidden = false;
      botao.textContent = 'Confirmar código';
      // SIMULADO: na demonstração mostramos o código na tela.
      // No sistema real ele chega SÓ pelo WhatsApp.
      document.getElementById('aviso-codigo').textContent =
        `Enviamos um código para o seu WhatsApp. (Demonstração: o código é ${r.codigoDemonstracao})`;
      campoCodigo.querySelector('input').focus();
      if (reenvio) toast('Novo código enviado.');
    } catch (e) {
      mostrarErroCampo(campoTel, e.message);
    } finally { botao.disabled = false; }
  }

  async function confirmarCodigo() {
    const entradaCodigo = campoCodigo.querySelector('input');
    if (entradaCodigo.value.replace(/\D/g, '').length !== 6) return mostrarErroCampo(campoCodigo, 'Digite os 6 números.');
    botao.disabled = true;
    try {
      const r = await api.verificarCodigo(estado.telefone, entradaCodigo.value);
      estado.codigoEnviado = false;
      estado.cliente = r.cliente ? { nome: r.cliente.nome, cadastrada: true } : { nome: null, cadastrada: false };
      irPara(r.cliente ? 'horario' : 'cadastro');
    } catch (e) {
      mostrarErroCampo(campoCodigo, e.message);
    } finally { botao.disabled = false; }
  }

  preencher(app,
    topo('Vamos começar', 'index.html'), passos(1),
    h('form', {
      class: 'secao', novalidate: true,
      onsubmit: (e) => { e.preventDefault(); estado.codigoEnviado && !areaCodigo.hidden ? confirmarCodigo() : enviarCodigo(); }
    },
      h('p', { class: 'texto-suave' }, 'Para proteger seus dados, confirmamos seu número antes de agendar. Se você já é cliente, a gente te reconhece.'),
      campoTel, areaCodigo, botao, reenviar,
      h('p', { class: 'texto-suave texto-pequeno', style: { textAlign: 'center' } }, 'Seus dados são usados só para o seu agendamento.')
    )
  );
}

// ---------- Etapa 1b: cadastro (só na primeira vez) ----------
function telaCadastro() {
  const campoNome = campo({ id: 'nome', rotulo: 'Nome completo', atributos: { autocomplete: 'name', maxlength: 80 } });
  const campoNasc = campo({ id: 'nascimento', rotulo: 'Data de nascimento', tipo: 'date', dica: 'Tem surpresa no seu aniversário.',
    atributos: { max: isoDia(new Date()) } });
  const consentimento = h('input', { type: 'checkbox', id: 'consentimento', checked: true });
  const politica = h('input', { type: 'checkbox', id: 'politica' });
  const linhaPolitica = h('label', { class: 'linha-check', for: 'politica' }, politica,
    h('span', {}, `Li e aceito: sinal de ${estado.config.sinalPercentual}% para confirmar, tolerância de ${estado.config.toleranciaMinutos} minutos e cancelamento até ${estado.config.cancelamentoHoras}h antes.`));
  const erroPolitica = h('span', { class: 'erro-campo', hidden: true, role: 'alert' }, 'Para agendar, aceite a política.');
  const botao = h('button', { type: 'submit', class: 'btn btn-primario btn-grande btn-bloco' }, 'Continuar');

  preencher(app,
    topo('Seu cadastro'), passos(1),
    h('form', {
      class: 'secao', novalidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        const nome = campoNome.querySelector('input').value;
        const nasc = campoNasc.querySelector('input').value;
        const erroNome = validarNome(nome); const erroNasc = validarNascimento(nasc);
        if (erroNome) mostrarErroCampo(campoNome, erroNome);
        if (erroNasc) mostrarErroCampo(campoNasc, erroNasc);
        erroPolitica.hidden = politica.checked;
        if (erroNome || erroNasc || !politica.checked) return;
        botao.disabled = true;
        try {
          const r = await api.cadastrarCliente({ nome, nascimento: nasc, consentimentoMensagens: consentimento.checked });
          estado.cliente = { nome: r.nome, cadastrada: true };
          irPara('horario');
        } catch (err) { toast(err.message, 'erro'); } finally { botao.disabled = false; }
      }
    },
      h('p', { class: 'texto-suave' }, 'Primeira vez por aqui? Só precisamos de duas informações.'),
      campoNome, campoNasc,
      h('label', { class: 'linha-check', for: 'consentimento' }, consentimento,
        h('span', {}, 'Quero receber pelo WhatsApp a confirmação, lembretes e promoções do studio.')),
      linhaPolitica, erroPolitica,
      botao,
      h('p', { class: 'texto-suave texto-pequeno' }, 'Seus dados ficam guardados com segurança e você pode pedir para apagar quando quiser (LGPD).')
    )
  );
}

// ---------- Etapa 2: profissional, dia e horário ----------
function telaHorario() {
  const ids = estado.servicos.map(s => s.id);
  // Só aparece quem faz TODOS os serviços escolhidos
  const elegiveis = estado.profissionais.filter(p => fazTodosOsServicos(p, ids));

  if (!elegiveis.length) {
    preencher(app, topo('Dia e horário', 'index.html'), passos(2),
      h('div', { class: 'secao' }, resumoServicos(),
        h('div', { class: 'vazio' }, h('strong', {}, 'Esses serviços são feitos por profissionais diferentes'),
          'Agende um serviço de cada vez, por favor.',
          h('div', { style: { marginTop: '14px' } }, h('a', { class: 'btn btn-primario', href: 'index.html' }, 'Voltar aos serviços')))));
    return;
  }
  if (!elegiveis.some(p => p.id === estado.profissionalId)) {
    estado.profissionalId = elegiveis.length === 1 ? elegiveis[0].id : null;
  }

  const areaAgenda = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } });
  const faixaProfissionais = h('div', { class: 'profissionais', role: 'group', 'aria-label': 'Escolha a profissional' },
    elegiveis.map(p => h('button', {
      type: 'button', class: `cartao-profissional tema-${p.cor || 'rosa'}`, 'aria-pressed': String(p.id === estado.profissionalId),
      onclick: (e) => {
        if (estado.profissionalId === p.id) return;
        estado.profissionalId = p.id;
        estado.diaEscolhido = null; estado.horaEscolhida = null; estado.jaProcurouDia = false;
        faixaProfissionais.querySelectorAll('.cartao-profissional').forEach(b => b.setAttribute('aria-pressed', 'false'));
        e.currentTarget.setAttribute('aria-pressed', 'true');
        desenharAgenda();
      }
    }, avatarPessoa(p, 64), h('span', {}, primeiroNome(p.nome)), p.papel === 'dona' ? h('small', {}, 'Nail designer') : h('small', {}, 'Profissional'),
      elegiveis.length > 1 ? h('strong', { class: 'preco-profissional' }, moeda(totalServicos(estado.servicos, p))) : null)));
  const areaResumo = h('div', {});

  preencher(app,
    topo('Dia e horário', 'index.html'), passos(2),
    h('div', { class: 'secao' },
      estado.cliente?.nome ? h('p', { style: { fontWeight: '700', color: 'var(--cor-primaria)' } }, `Oi, ${primeiroNome(estado.cliente.nome)}!`) : null,
      areaResumo,
      h('h2', {}, elegiveis.length > 1 ? 'Com quem você quer fazer?' : 'Quem vai te atender'),
      faixaProfissionais,
      areaAgenda
    )
  );
  desenharAgenda();

  function desenharAgenda() {
    preencher(areaResumo, resumoServicos()); // atualiza os preços para a profissional escolhida
    const profissional = elegiveis.find(p => p.id === estado.profissionalId);
    if (!profissional) {
      preencher(areaAgenda, h('p', { class: 'texto-suave' }, 'Escolha a profissional para ver os horários.'));
      return;
    }
    const dias = proximosDias(estado.config, profissional);
    if (!estado.diaEscolhido || !dias.some(d => d.iso === estado.diaEscolhido && d.aberto)) {
      estado.diaEscolhido = (dias.find(d => d.aberto) || dias[0]).iso;
    }
    const areaHorarios = h('div', { 'aria-live': 'polite' });
    const botao = h('button', { type: 'button', class: 'btn btn-primario btn-grande btn-bloco', disabled: true, onclick: reservar }, 'Escolha um horário');

    const faixaDias = h('div', { class: 'dias', role: 'group', 'aria-label': 'Escolha o dia' },
      dias.map(d => h('button', {
        type: 'button', class: 'dia', 'aria-pressed': String(d.iso === estado.diaEscolhido),
        'data-fechado': String(!d.aberto), disabled: !d.aberto,
        'aria-label': `${dataPorExtenso(d.data)}${d.aberto ? '' : ' (não atende)'}`,
        onclick: (e) => {
          estado.diaEscolhido = d.iso; estado.horaEscolhida = null;
          faixaDias.querySelectorAll('.dia').forEach(b => b.setAttribute('aria-pressed', 'false'));
          e.currentTarget.setAttribute('aria-pressed', 'true');
          carregarHorarios();
        }
      }, h('small', {}, diaSemanaCurto(d.data)), h('strong', {}, d.data.getDate()))));

    const pedido = (iso) => ({ isoDiaTexto: iso, servicoIds: ids, profissionalId: profissional.id });

    async function carregarHorarios() {
      atualizarBotao();
      preencher(areaHorarios, h('p', { class: 'texto-suave texto-pequeno' }, 'Buscando horários…'));
      try {
        const lista = await api.listarHorariosCliente(pedido(estado.diaEscolhido));
        if (!lista.some(x => x.livre)) {
          preencher(areaHorarios, h('div', { class: 'vazio' }, h('strong', {}, 'Dia lotado'), 'Não temos horários livres nesse dia. Tente outra data.'));
          return;
        }
        preencher(areaHorarios, h('div', { class: 'horarios', role: 'group', 'aria-label': 'Escolha o horário' },
          lista.map(x => h('button', {
            type: 'button', class: 'horario', disabled: !x.livre, 'aria-pressed': String(x.hora === estado.horaEscolhida),
            'aria-label': x.livre ? `${x.hora}` : `${x.hora} indisponível`,
            onclick: (e) => {
              estado.horaEscolhida = x.hora;
              areaHorarios.querySelectorAll('.horario').forEach(b => b.setAttribute('aria-pressed', 'false'));
              e.currentTarget.setAttribute('aria-pressed', 'true');
              atualizarBotao();
            }
          }, x.hora))));
      } catch (e) {
        preencher(areaHorarios, h('div', { class: 'vazio' }, e.message));
      }
    }

    function atualizarBotao() {
      const total = totalServicos(estado.servicos, profissional);
      if (estado.horaEscolhida) {
        botao.disabled = false;
        botao.textContent = `Pagar sinal de ${moeda(calcularSinal(total, estado.config.sinalPercentual))}`;
      } else {
        botao.disabled = true;
        botao.textContent = 'Escolha um horário';
      }
    }

    async function reservar() {
      botao.disabled = true;
      botao.textContent = 'Reservando…';
      try {
        estado.reserva = await api.criarReserva({ ...pedido(estado.diaEscolhido), horaTexto: estado.horaEscolhida });
        irPara('pagamento');
      } catch (e) {
        toast(e.message, 'erro');
        estado.horaEscolhida = null;
        carregarHorarios();
      }
    }

    // Na primeira vez, pula para o primeiro dia que ainda tem vaga
    // (ex.: à noite, o dia de hoje já acabou)
    async function escolherPrimeiroDiaComVaga() {
      if (estado.horaEscolhida || estado.jaProcurouDia) return;
      estado.jaProcurouDia = true;
      for (const d of dias.filter(x => x.aberto).slice(0, 7)) {
        try {
          const lista = await api.listarHorariosCliente(pedido(d.iso));
          if (lista.some(x => x.livre)) {
            estado.diaEscolhido = d.iso;
            faixaDias.querySelectorAll('.dia').forEach((b, i) => b.setAttribute('aria-pressed', String(dias[i].iso === d.iso)));
            const botaoDia = faixaDias.querySelector('[aria-pressed="true"]');
            if (botaoDia) botaoDia.scrollIntoView({ block: 'nearest', inline: 'center' });
            return;
          }
        } catch { return; }
      }
    }

    preencher(areaAgenda, h('h2', {}, 'Dia'), faixaDias, h('h2', {}, 'Horário'), areaHorarios, botao);
    escolherPrimeiroDiaComVaga().then(carregarHorarios);
  }
}

// ---------- Etapa 3: pagamento do sinal ----------
function telaPagamento() {
  const { agendamento, pix } = estado.reserva;
  const cronometro = h('span', { class: 'cronometro', role: 'timer' }, '--:--');
  const botaoPagar = h('button', { type: 'button', class: 'btn btn-primario btn-grande btn-bloco', onclick: pagar }, 'Simular pagamento (demonstração)');
  const botaoCopiar = h('button', {
    type: 'button', class: 'btn btn-escuro btn-bloco',
    onclick: async () => {
      try { await navigator.clipboard.writeText(pix.copiaECola); } catch { /* sem permissão */ }
      botaoCopiar.replaceChildren(icone('check'), 'Código copiado');
      botaoCopiar.className = 'btn btn-bloco status-confirmado';
    }
  }, icone('copiar'), 'Copiar código Pix');

  function atualizarCronometro() {
    const resta = Math.max(0, new Date(pix.expiraEm) - Date.now());
    const m = Math.floor(resta / 60000), s = Math.floor((resta % 60000) / 1000);
    cronometro.textContent = `Expira em ${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    if (resta === 0) {
      clearInterval(estado.cronometro);
      botaoPagar.disabled = true;
      toast('O tempo para pagar acabou e o horário foi liberado.', 'erro', 5000);
    }
  }

  async function pagar() {
    botaoPagar.disabled = true;
    botaoPagar.textContent = 'Aguardando confirmação do banco…';
    try {
      estado.reserva.agendamento = await api.simularPagamentoPix(agendamento.id);
      irPara('confirmado');
    } catch (e) {
      toast(e.message, 'erro', 5000);
      botaoPagar.textContent = 'Escolher outro horário';
      botaoPagar.disabled = false;
      botaoPagar.onclick = () => { estado.horaEscolhida = null; irPara('horario'); };
    }
  }

  const passo = (n, tom, texto) => h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center' } },
    h('span', { class: `passo-num tom-${tom}` }, n), h('span', {}, texto));

  preencher(app,
    topo('Pagamento', () => { estado.horaEscolhida = null; irPara('horario'); }), passos(3),
    h('div', { class: 'secao' },
      h('div', { class: 'cartao-pix' },
        h('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' } },
          h('div', {}, h('span', { class: 'rotulo-claro' }, 'SINAL PARA CONFIRMAR'), h('div', { class: 'valor' }, moeda(pix.valor))),
          cronometro),
        h('div', { class: 'linha-info' }, h('span', {}, `${dataPorExtenso(agendamento.inicio)} · ${hora(agendamento.inicio)}`), h('span', {}, moeda(agendamento.total))),
        h('div', { class: 'linha-info' }, h('span', {}, 'Restante no dia'), h('span', {}, moeda(agendamento.total - pix.valor)))
      ),
      h('div', { class: 'card', style: { display: 'flex', gap: '14px', alignItems: 'center' } },
        h('div', { class: 'qr-falso', role: 'img', 'aria-label': 'QR Code do Pix (demonstração)' }, icone('qr'), 'QR Code'),
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px', flex: '1' } },
          h('span', { class: 'texto-suave texto-pequeno' }, 'Escaneie o QR ou copie o código e pague no app do seu banco.'),
          botaoCopiar)
      ),
      h('h2', {}, 'Como funciona'),
      passo(1, 'rosa', 'Você paga o sinal pelo Pix'),
      passo(2, 'lilas', 'O sistema confirma sozinho, na hora'),
      passo(3, 'menta', 'Você recebe a confirmação no WhatsApp'),
      h('div', { class: 'aviso aviso-atencao' }, icone('info'),
        h('span', {}, `Demonstração: aqui o Pix não é real. No sistema final, o banco avisa o pagamento e a confirmação acontece sozinha.`)),
      botaoPagar
    )
  );
  atualizarCronometro();
  estado.cronometro = setInterval(atualizarCronometro, 1000);
}

// ---------- Etapa 4: confirmado ----------
function telaConfirmado() {
  const a = estado.reserva.agendamento;
  const e = estado.config.endereco;
  limparSelecao();
  preencher(app,
    passos(4),
    h('div', { class: 'secao', style: { textAlign: 'center' } },
      h('div', { class: 'sucesso-icone' }, icone('check')),
      h('h1', {}, 'Agendado!'),
      h('p', { class: 'texto-suave' }, `Pagamento recebido. Te esperamos, ${primeiroNome(a.cliente?.nome)}.`)
    ),
    h('div', { class: 'secao', style: { paddingTop: '0' } },
      h('div', { class: 'card' },
        h('div', { style: { display: 'flex', gap: '14px', alignItems: 'center' } },
          h('div', { class: 'icone-bloco tom-lilas', style: { width: '56px', height: '60px', flexDirection: 'column', borderRadius: '18px' } },
            h('small', { style: { fontSize: '11px', fontWeight: '800' } }, diaSemanaCurto(new Date(a.inicio)).toUpperCase()),
            h('strong', { style: { fontSize: '22px', lineHeight: '1' } }, new Date(a.inicio).getDate())),
          h('div', {},
            h('strong', {}, a.servicos.map(s => s.nome).join(' + ')),
            a.profissional ? h('p', { class: 'texto-pequeno', style: { color: 'var(--cor-primaria)', fontWeight: '700' } }, `com ${a.profissional.nome}`) : null,
            h('p', { class: 'texto-suave texto-pequeno' }, `${dataPorExtenso(a.inicio)} · ${hora(a.inicio)} às ${hora(a.fim)}`))
        ),
        h('div', { class: 'ingresso-divisor', style: { margin: '14px 0 8px' } }),
        h('div', { class: 'linha-info' }, h('span', {}, 'Sinal pago'), h('span', { style: { color: 'var(--status-confirmado-texto)' } }, moeda(a.sinal))),
        h('div', { class: 'linha-info' }, h('span', {}, 'Pagar no dia'), h('span', {}, moeda(a.faltaPagar)))
      ),
      h('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
        h('div', { style: { display: 'flex', gap: '12px' } },
          h('span', { class: 'icone-bloco tom-rosa' }, icone('pino')),
          h('div', {}, h('strong', {}, `${e.rua}, ${e.bairro}`), h('p', { class: 'texto-suave texto-pequeno' }, e.referencia))),
        h('a', { class: 'btn btn-escuro btn-bloco', href: e.mapsUrl, target: '_blank', rel: 'noopener noreferrer' }, icone('rota'), 'Ver rota no mapa')
      ),
      h('div', { class: 'aviso aviso-sucesso' }, icone('whatsapp'),
        h('span', {}, `Confirmação enviada no WhatsApp. Você recebe um lembrete 1 dia antes. Tolerância de ${estado.config.toleranciaMinutos} minutos.`)),
      h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' } },
        h('a', { class: 'btn btn-secundario btn-grande', href: 'index.html' }, 'Início'),
        h('button', { type: 'button', class: 'btn btn-primario btn-grande', onclick: () => baixarCalendario(a) }, 'Salvar na agenda'))
    )
  );
}

/** Gera um arquivo .ics, que o celular abre direto no app de calendário */
function baixarCalendario(a) {
  const formatar = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const e = estado.config.endereco;
  const linhas = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mery Chermont//Agenda//PT',
    'BEGIN:VEVENT', `UID:${a.id}@merychermont`, `DTSTAMP:${formatar(new Date())}`,
    `DTSTART:${formatar(a.inicio)}`, `DTEND:${formatar(a.fim)}`,
    `SUMMARY:${a.servicos.map(s => s.nome).join(' + ').replace(/[,;]/g, ' ')} - Mery Chermont`,
    `LOCATION:${`${e.rua} ${e.bairro} ${e.cidade}`.replace(/[,;]/g, ' ')}`,
    'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:Seu horário é daqui a 2 horas', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR'
  ];
  const arquivo = new Blob([linhas.join('\r\n')], { type: 'text/calendar' });
  const link = h('a', { href: URL.createObjectURL(arquivo), download: 'horario-mery-chermont.ics' });
  document.body.append(link); link.click(); link.remove();
}
