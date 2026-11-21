// ==========================================================
// API SIMULADA (MOCK)
//
// Este arquivo FINGE ser o servidor. Ele guarda os dados no
// localStorage do navegador e responde com Promises, do mesmo
// jeito que um fetch() para um servidor real responderia.
//
// Na fase do back-end, criamos o servidor.js com as MESMAS
// funções (mesmos nomes, mesmos parâmetros, mesmas respostas),
// só que fazendo fetch() para a API. As telas não mudam nada.
//
// Tudo marcado com // SIMULADO é algo que, no sistema real,
// acontece no servidor ou em um serviço externo.
// ==========================================================
import { gerarDadosIniciais, VERSAO_DADOS } from './dados-iniciais.js';
import { periodosOcupados, gerarHorarios, horarioEstaLivre } from '../regras/agenda.js';
import { totalServicos, duracaoServicos, calcularSinal, faltaPagar } from '../regras/pagamento.js';
import { preencherModelo } from '../regras/mensagens.js';
import { soNumeros, isoDia, juntarDiaHora, diaParaData, dataPorExtenso, hora, moeda, primeiroNome, centavos } from '../utils/formato.js';
import { validarTelefone, validarNome, validarNascimento, validarPreco, validarDuracao, validarTextoObrigatorio } from '../utils/validacao.js';

const CHAVE_BANCO = 'mc_demo_banco';
const CHAVE_SESSAO_CLIENTE = 'mc_demo_sessao_cliente';
const CHAVE_SESSAO_DONA = 'mc_demo_sessao_dona';

/** Erro "de negócio": a mensagem pode ser mostrada para a usuária */
export class ErroApi extends Error {
  constructor(mensagem, codigo = 'erro') { super(mensagem); this.codigo = codigo; }
}

// ---------- "Banco de dados" no localStorage ----------
function lerBanco() {
  let banco = null;
  try { banco = JSON.parse(localStorage.getItem(CHAVE_BANCO)); } catch { banco = null; }
  if (!banco || banco.versao !== VERSAO_DADOS) {
    banco = gerarDadosIniciais();
    gravarBanco(banco);
  }
  expirarPixVencidos(banco);
  return banco;
}

function gravarBanco(banco) {
  try {
    localStorage.setItem(CHAVE_BANCO, JSON.stringify(banco));
  } catch {
    throw new ErroApi('O espaço da demonstração acabou. Remova algumas fotos ou restaure os dados.', 'sem_espaco');
  }
}

/** Simula o tempo de resposta da internet, para a tela se comportar como no real */
const esperar = (ms = 120) => new Promise(r => setTimeout(r, ms));
/** Devolve uma cópia, para a tela nunca mexer direto no "banco" */
const copia = (obj) => JSON.parse(JSON.stringify(obj));
const novoId = (prefixo) => prefixo + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function expirarPixVencidos(banco) {
  const agora = new Date();
  let mudou = false;
  for (const a of banco.agendamentos) {
    if (a.status === 'pendente' && a.pixExpiraEm && new Date(a.pixExpiraEm) <= agora) {
      a.status = 'expirado';
      mudou = true;
    }
  }
  if (mudou) gravarBanco(banco);
}

function montarAgendamento(banco, a) {
  const cliente = banco.clientes.find(c => c.id === a.clienteId) || null;
  const servicos = banco.servicos.filter(s => a.servicoIds.includes(s.id));
  return { ...copia(a), cliente: cliente ? copia(cliente) : null, servicos: copia(servicos), faltaPagar: faltaPagar(a) };
}

function textoEndereco(config) {
  const e = config.endereco;
  return `${e.rua}, ${e.bairro} — ${e.cidade}`;
}

function registrarMensagem(banco, { clienteId, tipo, agendamento }) {
  const cliente = banco.clientes.find(c => c.id === clienteId);
  if (!cliente || !cliente.consentimentoMensagens) return; // LGPD: só envia para quem aceitou
  const servicos = agendamento ? banco.servicos.filter(s => agendamento.servicoIds.includes(s.id)) : [];
  const texto = preencherModelo(banco.modelos[tipo], {
    nome: primeiroNome(cliente.nome),
    servico: servicos.map(s => s.nome).join(' + '),
    data: agendamento ? dataPorExtenso(agendamento.inicio) : '',
    hora: agendamento ? hora(agendamento.inicio) : '',
    restante: agendamento ? moeda(faltaPagar(agendamento)) : '',
    endereco: textoEndereco(banco.config),
    mapa: banco.config.endereco.mapsUrl
  });
  // SIMULADO: no real, aqui o servidor chama a API do WhatsApp (Meta Cloud API)
  banco.mensagensEnviadas.unshift({ id: novoId('msg'), clienteId, tipo, texto, em: new Date().toISOString() });
  banco.mensagensEnviadas = banco.mensagensEnviadas.slice(0, 200);
}

// ==========================================================
// PÁGINA PÚBLICA (CLIENTE)
// ==========================================================

/** Dados que qualquer pessoa pode ver na página da Mery */
export async function obterPaginaPublica() {
  await esperar();
  const b = lerBanco();
  return copia({
    config: b.config,
    servicos: b.servicos.filter(s => s.ativo),
    portfolio: b.portfolio,
    produtos: b.produtos.filter(p => p.ativo)
  });
}

// ---------- Verificação do WhatsApp ----------

/**
 * Envia um código de 6 dígitos para o WhatsApp.
 * SIMULADO: o código volta na resposta só para a demonstração.
 * No real, o servidor NUNCA devolve o código: ele vai só pelo WhatsApp,
 * e fica guardado no servidor em forma de hash (como senha).
 */
export async function enviarCodigoWhatsApp(telefoneDigitado) {
  await esperar(400);
  const erro = validarTelefone(telefoneDigitado);
  if (erro) throw new ErroApi(erro, 'telefone_invalido');
  const tel = soNumeros(telefoneDigitado);
  const b = lerBanco();

  // Limite de envios: no máximo 3 códigos a cada 10 minutos por número.
  // Sem isso, alguém poderia disparar milhares de códigos e gerar custo.
  const agora = Date.now();
  const historico = (b.tentativasEnvio[tel] || []).filter(t => agora - t < 10 * 60000);
  if (historico.length >= 3) throw new ErroApi('Muitos códigos pedidos. Espere alguns minutos e tente de novo.', 'limite_envio');
  b.tentativasEnvio[tel] = [...historico, agora];

  const codigo = String(Math.floor(100000 + Math.random() * 900000));
  b.codigosVerificacao[tel] = { codigo, expiraEm: agora + 10 * 60000, tentativas: 0 };
  gravarBanco(b);
  return { enviado: true, codigoDemonstracao: codigo };
}

/** Confere o código. Se certo, abre a sessão da cliente. */
export async function verificarCodigo(telefoneDigitado, codigoDigitado) {
  await esperar(300);
  const tel = soNumeros(telefoneDigitado);
  const b = lerBanco();
  const registro = b.codigosVerificacao[tel];
  if (!registro) throw new ErroApi('Peça um novo código.', 'sem_codigo');
  if (Date.now() > registro.expiraEm) {
    delete b.codigosVerificacao[tel]; gravarBanco(b);
    throw new ErroApi('Esse código expirou. Peça um novo.', 'codigo_expirado');
  }
  if (registro.tentativas >= 5) throw new ErroApi('Muitas tentativas erradas. Peça um novo código.', 'muitas_tentativas');
  if (soNumeros(codigoDigitado) !== registro.codigo) {
    registro.tentativas++; gravarBanco(b);
    throw new ErroApi(`Código incorreto. Restam ${5 - registro.tentativas} tentativas.`, 'codigo_errado');
  }
  delete b.codigosVerificacao[tel];
  gravarBanco(b);
  // SIMULADO: no real, o servidor cria um cookie de sessão seguro (HttpOnly),
  // que o JavaScript nem consegue ler.
  sessionStorage.setItem(CHAVE_SESSAO_CLIENTE, JSON.stringify({ telefone: tel, em: Date.now() }));
  const cliente = b.clientes.find(c => c.telefone === tel);
  return { verificado: true, cliente: cliente ? { nome: cliente.nome } : null };
}

function telefoneDaSessao() {
  try {
    const s = JSON.parse(sessionStorage.getItem(CHAVE_SESSAO_CLIENTE));
    return s?.telefone || null;
  } catch { return null; }
}

function clienteDaSessao(b) {
  const tel = telefoneDaSessao();
  if (!tel) throw new ErroApi('Confirme seu WhatsApp para continuar.', 'sem_sessao');
  return { tel, cliente: b.clientes.find(c => c.telefone === tel) || null };
}

/** Quem está agendando agora (só depois de confirmar o WhatsApp) */
export async function obterClienteAtual() {
  await esperar(60);
  const b = lerBanco();
  const tel = telefoneDaSessao();
  if (!tel) return null;
  const cliente = b.clientes.find(c => c.telefone === tel);
  // Só devolve o necessário para a tela (nada de motivo de restrição!)
  return { telefone: tel, cadastrada: !!cliente, nome: cliente?.nome || null };
}

export async function sairCliente() {
  sessionStorage.removeItem(CHAVE_SESSAO_CLIENTE);
}

/** Primeiro acesso: completa o cadastro */
export async function cadastrarCliente({ nome, nascimento, consentimentoMensagens }) {
  await esperar(250);
  const b = lerBanco();
  const { tel, cliente } = clienteDaSessao(b);
  if (cliente) return { nome: cliente.nome };
  const erro = validarNome(nome) || validarNascimento(nascimento);
  if (erro) throw new ErroApi(erro, 'dados_invalidos');
  b.clientes.push({
    id: novoId('cli'), nome: nome.trim(), telefone: tel, nascimento,
    consentimentoMensagens: !!consentimentoMensagens, criadoEm: new Date().toISOString(),
    observacoes: '', restrita: false, restricaoMotivo: '', restricaoEm: null
  });
  gravarBanco(b);
  return { nome: nome.trim() };
}

/**
 * Horários do dia para a cliente.
 * Se a cliente tiver restrição, TODOS aparecem como indisponíveis,
 * exatamente como num dia lotado. A resposta tem o mesmo formato,
 * para não dar nenhuma pista. (No real, isso é decidido no servidor.)
 */
export async function listarHorariosCliente({ isoDiaTexto, servicoIds }) {
  await esperar(150);
  const b = lerBanco();
  const { cliente } = clienteDaSessao(b);
  const servs = b.servicos.filter(s => s.ativo && servicoIds.includes(s.id));
  if (!servs.length) throw new ErroApi('Escolha pelo menos um serviço.', 'sem_servico');
  const ocupados = periodosOcupados(b.agendamentos, b.bloqueios);
  const horarios = gerarHorarios({ config: b.config, isoDiaTexto, duracaoMinutos: duracaoServicos(servs), ocupados });
  if (cliente?.restrita) return horarios.map(hh => ({ hora: hh.hora, livre: false }));
  return horarios;
}

/** Cria a reserva e o Pix do sinal. O horário fica segurado até o Pix vencer. */
export async function criarReserva({ servicoIds, isoDiaTexto, horaTexto }) {
  await esperar(400);
  const b = lerBanco();
  const { cliente } = clienteDaSessao(b);
  if (!cliente) throw new ErroApi('Complete seu cadastro para continuar.', 'sem_cadastro');
  const servs = b.servicos.filter(s => s.ativo && servicoIds.includes(s.id));
  if (!servs.length) throw new ErroApi('Escolha pelo menos um serviço.', 'sem_servico');

  const inicio = juntarDiaHora(isoDiaTexto, horaTexto);
  const duracao = duracaoServicos(servs);
  const ocupados = periodosOcupados(b.agendamentos, b.bloqueios);
  // Confere DE NOVO na hora de salvar: alguém pode ter pego o horário nesse meio-tempo
  const livre = !cliente.restrita && horarioEstaLivre({ config: b.config, inicio, duracaoMinutos: duracao, ocupados });
  if (!livre) throw new ErroApi('Esse horário acabou de ficar indisponível. Escolha outro.', 'horario_ocupado');

  // O valor é calculado aqui ("no servidor"), nunca aceito pronto da tela
  const total = totalServicos(servs);
  const sinal = calcularSinal(total, b.config.sinalPercentual);
  const agendamento = {
    id: novoId('ag'), clienteId: cliente.id, servicoIds: servs.map(s => s.id),
    inicio: inicio.toISOString(), fim: new Date(inicio.getTime() + duracao * 60000).toISOString(),
    total, sinal, status: 'pendente', pagamentos: [], criadoEm: new Date().toISOString(),
    pixExpiraEm: new Date(Date.now() + b.config.prazoPagamentoMinutos * 60000).toISOString(),
    origem: 'online'
  };
  b.agendamentos.push(agendamento);
  gravarBanco(b);
  return {
    agendamento: montarAgendamento(b, agendamento),
    // SIMULADO: no real, este código vem do Mercado Pago (API de Orders)
    pix: { valor: sinal, copiaECola: `00020126DEMO-MERYCHERMONT-${agendamento.id}-${sinal.toFixed(2)}5303986`, expiraEm: agendamento.pixExpiraEm }
  };
}

/** A própria cliente consulta a reserva dela (e só a dela) */
export async function obterMinhaReserva(id) {
  await esperar(100);
  const b = lerBanco();
  const { cliente } = clienteDaSessao(b);
  const a = b.agendamentos.find(x => x.id === id);
  if (!a || !cliente || a.clienteId !== cliente.id) throw new ErroApi('Reserva não encontrada.', 'nao_encontrado');
  return montarAgendamento(b, a);
}

/**
 * SIMULADO: no real, NINGUÉM chama isso pela tela.
 * Quem avisa que o Pix caiu é o Mercado Pago (webhook) direto no servidor,
 * e o servidor confere o pagamento antes de confirmar.
 */
export async function simularPagamentoPix(id) {
  await esperar(900);
  const b = lerBanco();
  const a = b.agendamentos.find(x => x.id === id);
  if (!a) throw new ErroApi('Reserva não encontrada.', 'nao_encontrado');
  if (a.status === 'expirado') throw new ErroApi('O tempo para pagar acabou e o horário foi liberado. Faça uma nova reserva.', 'expirado');
  if (a.status !== 'pendente') return montarAgendamento(b, a);
  a.pagamentos.push({ tipo: 'sinal', valor: a.sinal, metodo: 'pix', em: new Date().toISOString() });
  a.status = 'confirmado';
  a.pixExpiraEm = null;
  registrarMensagem(b, { clienteId: a.clienteId, tipo: 'confirmacao', agendamento: a });
  gravarBanco(b);
  return montarAgendamento(b, a);
}

// ==========================================================
// PAINEL DA DONA
// ==========================================================

/**
 * SIMULADO: login de demonstração com senha fixa.
 * No real: senha guardada com hash (bcrypt/argon2) no servidor,
 * limite de tentativas e cookie de sessão seguro.
 * Esconder páginas no navegador NÃO protege nada; quem protege é o servidor.
 */
export const SENHA_DEMONSTRACAO = 'mery2026';

export async function entrarPainel(senha) {
  await esperar(400);
  if (senha !== SENHA_DEMONSTRACAO) throw new ErroApi('Senha incorreta.', 'senha_errada');
  sessionStorage.setItem(CHAVE_SESSAO_DONA, String(Date.now()));
  return { ok: true };
}
export function estaLogada() { return !!sessionStorage.getItem(CHAVE_SESSAO_DONA); }
export async function sairPainel() { sessionStorage.removeItem(CHAVE_SESSAO_DONA); }

function exigirDona() {
  if (!estaLogada()) throw new ErroApi('Faça login para continuar.', 'sem_login');
}

// ---------- Configurações ----------
export async function obterConfig() {
  await esperar(60);
  return copia(lerBanco().config);
}

export async function salvarConfig(novaConfig) {
  exigirDona(); await esperar();
  const b = lerBanco();
  const pct = Number(novaConfig.sinalPercentual);
  if (!(pct >= 0 && pct <= 100)) throw new ErroApi('O sinal deve ser entre 0 e 100%.');
  for (const [dia, h] of Object.entries(novaConfig.horarios || {})) {
    if (h && !(h.abre < h.fecha)) throw new ErroApi(`Confira o horário de ${['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][dia]}: abre depois de fechar.`);
  }
  if (typeof novaConfig.mensagemDivulgacao === 'string') novaConfig.mensagemDivulgacao = novaConfig.mensagemDivulgacao.slice(0, 600);
  b.config = { ...b.config, ...novaConfig, endereco: { ...b.config.endereco, ...(novaConfig.endereco || {}) } };
  gravarBanco(b);
  return copia(b.config);
}

// ---------- Agenda ----------
export async function listarAgendamentos({ deIso, ateIso }) {
  exigirDona(); await esperar();
  const b = lerBanco();
  const de = diaParaData(deIso);
  const ate = new Date(diaParaData(ateIso).getTime() + 86400000);
  return b.agendamentos
    .filter(a => new Date(a.inicio) >= de && new Date(a.inicio) < ate)
    .sort((x, y) => new Date(x.inicio) - new Date(y.inicio))
    .map(a => montarAgendamento(b, a));
}

export async function obterAgendamento(id) {
  exigirDona(); await esperar(80);
  const b = lerBanco();
  const a = b.agendamentos.find(x => x.id === id);
  if (!a) throw new ErroApi('Agendamento não encontrado.', 'nao_encontrado');
  return montarAgendamento(b, a);
}

export async function registrarPagamento(id, { metodo, valor }) {
  exigirDona(); await esperar(300);
  const b = lerBanco();
  const a = b.agendamentos.find(x => x.id === id);
  if (!a) throw new ErroApi('Agendamento não encontrado.');
  const falta = faltaPagar(a);
  const v = centavos(valor ?? falta);
  if (!(v > 0)) throw new ErroApi('Informe um valor maior que zero.');
  if (v > falta) throw new ErroApi(`O valor passa do que falta (${moeda(falta)}).`);
  a.pagamentos.push({ tipo: 'restante', valor: v, metodo, em: new Date().toISOString() });
  if (faltaPagar(a) === 0 && ['confirmado', 'pendente'].includes(a.status)) a.status = 'concluido';
  gravarBanco(b);
  return montarAgendamento(b, a);
}

export async function alterarStatus(id, status) {
  exigirDona(); await esperar(200);
  const permitidos = ['confirmado', 'concluido', 'cancelado', 'faltou'];
  if (!permitidos.includes(status)) throw new ErroApi('Status inválido.');
  const b = lerBanco();
  const a = b.agendamentos.find(x => x.id === id);
  if (!a) throw new ErroApi('Agendamento não encontrado.');
  a.status = status;
  gravarBanco(b);
  return montarAgendamento(b, a);
}

/** Horários para a dona marcar manualmente (sem regra de antecedência e sem restrição) */
export async function listarHorariosDona({ isoDiaTexto, servicoIds, ignorarId = null }) {
  exigirDona(); await esperar(80);
  const b = lerBanco();
  const servs = b.servicos.filter(s => servicoIds.includes(s.id));
  if (!servs.length) return [];
  const ocupados = periodosOcupados(b.agendamentos.filter(a => a.id !== ignorarId), b.bloqueios);
  return gerarHorarios({
    config: { ...b.config, antecedenciaMinimaHoras: 0 }, isoDiaTexto,
    duracaoMinutos: duracaoServicos(servs), ocupados
  });
}

export async function criarAgendamentoManual({ clienteId, servicoIds, isoDiaTexto, horaTexto, sinalPago, metodoSinal = 'pix' }) {
  exigirDona(); await esperar(300);
  const b = lerBanco();
  const cliente = b.clientes.find(c => c.id === clienteId);
  if (!cliente) throw new ErroApi('Escolha a cliente.');
  const servs = b.servicos.filter(s => servicoIds.includes(s.id));
  if (!servs.length) throw new ErroApi('Escolha pelo menos um serviço.');
  if (!horaTexto) throw new ErroApi('Escolha o horário.');
  const inicio = juntarDiaHora(isoDiaTexto, horaTexto);
  const duracao = duracaoServicos(servs);
  const ocupados = periodosOcupados(b.agendamentos, b.bloqueios);
  const livre = horarioEstaLivre({ config: { ...b.config, antecedenciaMinimaHoras: 0 }, inicio, duracaoMinutos: duracao, ocupados, agora: new Date(0) });
  if (!livre) throw new ErroApi('Esse horário bate com outro agendamento ou bloqueio.');
  const total = totalServicos(servs);
  const sinal = calcularSinal(total, b.config.sinalPercentual);
  const a = {
    id: novoId('ag'), clienteId, servicoIds: servs.map(s => s.id),
    inicio: inicio.toISOString(), fim: new Date(inicio.getTime() + duracao * 60000).toISOString(),
    total, sinal, status: 'confirmado',
    pagamentos: sinalPago ? [{ tipo: 'sinal', valor: sinal, metodo: metodoSinal, em: new Date().toISOString() }] : [],
    criadoEm: new Date().toISOString(), pixExpiraEm: null, origem: 'manual'
  };
  b.agendamentos.push(a);
  registrarMensagem(b, { clienteId, tipo: 'confirmacao', agendamento: a });
  gravarBanco(b);
  return montarAgendamento(b, a);
}

// ---------- Bloqueios ----------
export async function listarBloqueios() {
  exigirDona(); await esperar(80);
  const b = lerBanco();
  const hoje = diaParaData(isoDia(new Date()));
  return copia(b.bloqueios.filter(x => new Date(x.fim) >= hoje).sort((x, y) => new Date(x.inicio) - new Date(y.inicio)));
}

export async function criarBloqueio({ isoDiaTexto, inicioHora, fimHora, motivo }) {
  exigirDona(); await esperar(200);
  if (!isoDiaTexto || !inicioHora || !fimHora) throw new ErroApi('Preencha dia e horários.');
  if (inicioHora >= fimHora) throw new ErroApi('O fim precisa ser depois do início.');
  const b = lerBanco();
  b.bloqueios.push({
    id: novoId('blq'), motivo: String(motivo || '').trim().slice(0, 80) || 'Bloqueado',
    inicio: juntarDiaHora(isoDiaTexto, inicioHora).toISOString(),
    fim: juntarDiaHora(isoDiaTexto, fimHora).toISOString()
  });
  gravarBanco(b);
}

export async function removerBloqueio(id) {
  exigirDona(); await esperar(150);
  const b = lerBanco();
  b.bloqueios = b.bloqueios.filter(x => x.id !== id);
  gravarBanco(b);
}

// ---------- Clientes ----------
export async function listarClientes({ busca = '' } = {}) {
  exigirDona(); await esperar(100);
  const b = lerBanco();
  const termo = busca.trim().toLowerCase();
  const numeros = soNumeros(busca);
  return b.clientes
    .filter(c => !termo || c.nome.toLowerCase().includes(termo) || (numeros && c.telefone.includes(numeros)))
    .sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'))
    .map(c => {
      const ags = b.agendamentos.filter(a => a.clienteId === c.id);
      const concluidos = ags.filter(a => a.status === 'concluido');
      const ultimo = concluidos.sort((x, y) => new Date(y.inicio) - new Date(x.inicio))[0];
      return { ...copia(c), visitas: concluidos.length, ultimaVisita: ultimo?.inicio || null, faltas: ags.filter(a => a.status === 'faltou').length };
    });
}

export async function obterCliente(id) {
  exigirDona(); await esperar(80);
  const b = lerBanco();
  const c = b.clientes.find(x => x.id === id);
  if (!c) throw new ErroApi('Cliente não encontrada.');
  const historico = b.agendamentos.filter(a => a.clienteId === id)
    .sort((x, y) => new Date(y.inicio) - new Date(x.inicio)).map(a => montarAgendamento(b, a));
  const gasto = centavos(historico.reduce((s, a) => s + a.pagamentos.reduce((t, p) => t + p.valor, 0), 0));
  return { ...copia(c), historico, gasto };
}

export async function salvarCliente(dados) {
  exigirDona(); await esperar(200);
  const erro = validarNome(dados.nome) || validarTelefone(dados.telefone) || (dados.nascimento ? validarNascimento(dados.nascimento) : null);
  if (erro) throw new ErroApi(erro);
  const b = lerBanco();
  const tel = soNumeros(dados.telefone);
  const outra = b.clientes.find(c => c.telefone === tel && c.id !== dados.id);
  if (outra) throw new ErroApi(`Esse WhatsApp já é da cliente ${outra.nome}.`);
  if (dados.id) {
    const c = b.clientes.find(x => x.id === dados.id);
    if (!c) throw new ErroApi('Cliente não encontrada.');
    Object.assign(c, { nome: dados.nome.trim(), telefone: tel, nascimento: dados.nascimento || '', observacoes: String(dados.observacoes || '').slice(0, 500) });
  } else {
    b.clientes.push({
      id: novoId('cli'), nome: dados.nome.trim(), telefone: tel, nascimento: dados.nascimento || '',
      consentimentoMensagens: !!dados.consentimentoMensagens, criadoEm: new Date().toISOString(),
      observacoes: String(dados.observacoes || '').slice(0, 500), restrita: false, restricaoMotivo: '', restricaoEm: null
    });
  }
  gravarBanco(b);
}

export async function definirRestricao(id, { restrita, motivo }) {
  exigirDona(); await esperar(200);
  const b = lerBanco();
  const c = b.clientes.find(x => x.id === id);
  if (!c) throw new ErroApi('Cliente não encontrada.');
  if (restrita) {
    const erro = validarTextoObrigatorio(motivo, 'o motivo', 300);
    if (erro) throw new ErroApi(erro);
    Object.assign(c, { restrita: true, restricaoMotivo: motivo.trim(), restricaoEm: new Date().toISOString() });
  } else {
    Object.assign(c, { restrita: false, restricaoMotivo: '', restricaoEm: null });
  }
  gravarBanco(b);
}

// ---------- Serviços ----------
export async function listarServicos({ incluirInativos = false } = {}) {
  await esperar(60);
  const b = lerBanco();
  return copia(incluirInativos ? b.servicos : b.servicos.filter(s => s.ativo));
}

export async function salvarServico(dados) {
  exigirDona(); await esperar(200);
  const erro = validarTextoObrigatorio(dados.nome, 'o nome', 90) || validarPreco(dados.preco) || validarDuracao(dados.duracaoMinutos);
  if (erro) throw new ErroApi(erro);
  const b = lerBanco();
  const limpo = {
    nome: dados.nome.trim(), categoria: String(dados.categoria || '').trim().slice(0, 30) || 'Geral',
    preco: centavos(dados.preco), duracaoMinutos: Number(dados.duracaoMinutos),
    descricao: String(dados.descricao || '').trim().slice(0, 600),
    inclui: (dados.inclui || []).map(i => String(i).trim()).filter(Boolean).slice(0, 8),
    tom: dados.tom || 'rosa'
  };
  if (dados.id) {
    Object.assign(b.servicos.find(s => s.id === dados.id), limpo);
  } else {
    b.servicos.push({ id: novoId('srv'), ativo: true, icone: 'estrela', ...limpo });
  }
  gravarBanco(b);
}

export async function alternarServico(id) {
  exigirDona(); await esperar(150);
  const b = lerBanco();
  const s = b.servicos.find(x => x.id === id);
  s.ativo = !s.ativo;
  gravarBanco(b);
}

// ---------- Portfólio ----------
export async function listarPortfolio() {
  await esperar(80);
  return copia(lerBanco().portfolio.sort((x, y) => new Date(y.criadoEm) - new Date(x.criadoEm)));
}

export async function salvarItemPortfolio({ titulo, categoria, servicoId, imagem }) {
  exigirDona(); await esperar(300);
  const erro = validarTextoObrigatorio(titulo, 'o título', 60);
  if (erro) throw new ErroApi(erro);
  if (!imagem || !imagem.startsWith('data:image/jpeg')) throw new ErroApi('Escolha uma foto.');
  const b = lerBanco();
  b.portfolio.unshift({
    id: novoId('pf'), titulo: titulo.trim(), categoria: String(categoria || 'Geral').trim().slice(0, 30),
    servicoId: servicoId || null, tom: 'rosa', imagem, criadoEm: new Date().toISOString()
  });
  gravarBanco(b);
}

export async function removerItemPortfolio(id) {
  exigirDona(); await esperar(150);
  const b = lerBanco();
  b.portfolio = b.portfolio.filter(p => p.id !== id);
  gravarBanco(b);
}

// ---------- Loja ----------
export async function listarProdutos() {
  exigirDona(); await esperar(80);
  return copia(lerBanco().produtos);
}

export async function salvarProduto(dados) {
  exigirDona(); await esperar(200);
  const erro = validarTextoObrigatorio(dados.nome, 'o nome', 60) || validarPreco(dados.preco);
  if (erro) throw new ErroApi(erro);
  const estoque = Number(dados.estoque);
  if (!Number.isInteger(estoque) || estoque < 0) throw new ErroApi('Estoque precisa ser um número inteiro (0 ou mais).');
  const b = lerBanco();
  const limpo = { nome: dados.nome.trim(), preco: centavos(dados.preco), estoque, descricao: String(dados.descricao || '').trim().slice(0, 200) };
  if (dados.id) Object.assign(b.produtos.find(p => p.id === dados.id), limpo);
  else b.produtos.push({ id: novoId('pr'), ativo: true, ...limpo });
  gravarBanco(b);
}

export async function ajustarEstoque(id, delta) {
  exigirDona(); await esperar(80);
  const b = lerBanco();
  const p = b.produtos.find(x => x.id === id);
  p.estoque = Math.max(0, p.estoque + delta);
  gravarBanco(b);
  return p.estoque;
}

export async function alternarProduto(id) {
  exigirDona(); await esperar(120);
  const b = lerBanco();
  const p = b.produtos.find(x => x.id === id);
  p.ativo = !p.ativo;
  gravarBanco(b);
}

// ---------- Mensagens ----------
export async function obterModelos() {
  exigirDona(); await esperar(60);
  return copia(lerBanco().modelos);
}

export async function salvarModelo(tipo, texto) {
  exigirDona(); await esperar(200);
  const erro = validarTextoObrigatorio(texto, 'o texto da mensagem', 700);
  if (erro) throw new ErroApi(erro);
  const b = lerBanco();
  if (!(tipo in b.modelos)) throw new ErroApi('Tipo de mensagem inválido.');
  // Observação: no WhatsApp oficial, mudar o texto exige nova aprovação do modelo pela Meta.
  b.modelos[tipo] = texto.trim();
  gravarBanco(b);
}

export async function listarMensagensEnviadas() {
  exigirDona(); await esperar(80);
  const b = lerBanco();
  return b.mensagensEnviadas.map(m => ({ ...copia(m), cliente: b.clientes.find(c => c.id === m.clienteId)?.nome || '—' }));
}

export async function aniversariantesProximos(dias = 7) {
  exigirDona(); await esperar(80);
  const b = lerBanco();
  const hoje = diaParaData(isoDia(new Date()));
  return b.clientes.filter(c => c.nascimento).map(c => {
    const [, m, d] = c.nascimento.split('-').map(Number);
    let proximo = new Date(hoje.getFullYear(), m - 1, d);
    if (proximo < hoje) proximo = new Date(hoje.getFullYear() + 1, m - 1, d);
    const emDias = Math.round((proximo - hoje) / 86400000);
    const jaEnviada = b.mensagensEnviadas.some(msg => msg.clienteId === c.id && msg.tipo === 'aniversario' && isoDia(msg.em) === isoDia(new Date()));
    return { id: c.id, nome: c.nome, data: proximo.toISOString(), emDias, consentimento: c.consentimentoMensagens, jaEnviada };
  }).filter(x => x.emDias <= dias).sort((x, y) => x.emDias - y.emDias);
}

/** SIMULADO: no real, um agendador no servidor faz isso sozinho todo dia de manhã */
export async function enviarMensagemAniversario(clienteId) {
  exigirDona(); await esperar(400);
  const b = lerBanco();
  const c = b.clientes.find(x => x.id === clienteId);
  if (!c?.consentimentoMensagens) throw new ErroApi('Essa cliente não autorizou receber mensagens.');
  registrarMensagem(b, { clienteId, tipo: 'aniversario' });
  gravarBanco(b);
}

// ---------- Financeiro ----------
export async function resumoFinanceiro({ deIso, ateIso }) {
  exigirDona(); await esperar(120);
  const b = lerBanco();
  const de = diaParaData(deIso);
  const ate = new Date(diaParaData(ateIso).getTime() + 86400000);
  const noPeriodo = (data) => new Date(data) >= de && new Date(data) < ate;

  const pagamentos = b.agendamentos.flatMap(a => a.pagamentos.map(p => ({ ...p, agendamentoId: a.id }))).filter(p => noPeriodo(p.em));
  const recebido = centavos(pagamentos.reduce((s, p) => s + p.valor, 0));
  const porMetodo = { pix: 0, dinheiro: 0, cartao: 0 };
  pagamentos.forEach(p => { porMetodo[p.metodo] = centavos((porMetodo[p.metodo] || 0) + p.valor); });

  const ags = b.agendamentos.filter(a => noPeriodo(a.inicio));
  const concluidos = ags.filter(a => a.status === 'concluido');
  const faltas = ags.filter(a => a.status === 'faltou');
  const sinaisRetidos = centavos(faltas.reduce((s, a) => s + a.pagamentos.reduce((t, p) => t + p.valor, 0), 0));
  const aReceber = centavos(b.agendamentos.filter(a => a.status === 'confirmado' && noPeriodo(a.inicio)).reduce((s, a) => s + faltaPagar(a), 0));

  const contagem = {};
  concluidos.forEach(a => a.servicoIds.forEach(id => { contagem[id] = (contagem[id] || 0) + 1; }));
  const servicosMaisFeitos = Object.entries(contagem)
    .map(([id, qtd]) => ({ nome: b.servicos.find(s => s.id === id)?.nome || '—', qtd }))
    .sort((x, y) => y.qtd - x.qtd).slice(0, 5);

  return {
    recebido, porMetodo, aReceber, sinaisRetidos,
    atendimentos: concluidos.length, faltas: faltas.length,
    cancelados: ags.filter(a => a.status === 'cancelado').length,
    ticketMedio: concluidos.length ? centavos(concluidos.reduce((s, a) => s + a.total, 0) / concluidos.length) : 0,
    servicosMaisFeitos
  };
}

// ---------- Demonstração ----------
export async function restaurarDemonstracao() {
  localStorage.removeItem(CHAVE_BANCO);
  sessionStorage.removeItem(CHAVE_SESSAO_CLIENTE);
  lerBanco();
}
