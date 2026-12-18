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
import { corValida } from '../regras/cores.js';
import { periodosOcupados, gerarHorarios, horarioEstaLivre, fazTodosOsServicos, expedienteDoDia, validarExpediente } from '../regras/agenda.js';
import { totalServicos, duracaoServicos, calcularSinal, faltaPagar, precoServico } from '../regras/pagamento.js';
import { preencherModelo } from '../regras/mensagens.js';
import { soNumeros, isoDia, juntarDiaHora, diaParaData, dataPorExtenso, hora, moeda, primeiroNome, centavos } from '../utils/formato.js';
import { validarTelefone, validarNome, validarNascimento, validarPreco, validarDuracao, validarTextoObrigatorio } from '../utils/validacao.js';

const CHAVE_BANCO = 'mc_demo_banco';
const CHAVE_SESSAO_CLIENTE = 'mc_demo_sessao_cliente';
const CHAVE_SESSAO_PAINEL = 'mc_demo_sessao_painel';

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
  const prof = banco.profissionais.find(p => p.id === a.profissionalId);
  // Preço que valeu no dia (guardado em "itens"); se não tiver, calcula pelo preço atual
  const servicos = banco.servicos.filter(s => a.servicoIds.includes(s.id)).map(s => ({
    ...s, preco: a.itens?.find(i => i.servicoId === s.id)?.preco ?? precoServico(s, prof)
  }));
  return {
    ...copia(a), adicionais: copia(a.adicionais || []), cliente: cliente ? copia(cliente) : null, servicos: copia(servicos), faltaPagar: faltaPagar(a),
    profissional: prof ? perfilPublico(prof) : null
  };
}

/** Só o que pode ser mostrado de uma profissional (nunca usuário/senha) */
function perfilPublico(p) {
  // Dias e horários de atendimento são públicos (a cliente precisa ver o calendário)
  return { id: p.id, nome: p.nome, foto: p.foto || null, papel: p.papel, servicoIds: [...p.servicoIds], ativo: p.ativo, cor: corValida(p.cor), horarios: copia(p.horarios), precos: copia(p.precos || {}) };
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
    profissional: agendamento ? primeiroNome(banco.profissionais.find(p => p.id === agendamento.profissionalId)?.nome || '') : '',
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
  const ativas = b.profissionais.filter(p => p.ativo);
  const dona = b.profissionais.find(p => p.papel === 'dona');
  return copia({
    config: { ...b.config, horariosDona: dona?.horarios || {} },
    fotoDona: dona?.foto || null,
    // Só aparece o serviço que alguma profissional ativa faz
    servicos: b.servicos.filter(s => s.ativo && ativas.some(p => p.servicoIds.includes(s.id))),
    profissionais: ativas.map(perfilPublico),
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
export async function listarHorariosCliente({ isoDiaTexto, servicoIds, profissionalId }) {
  await esperar(150);
  const b = lerBanco();
  const { cliente } = clienteDaSessao(b);
  const servs = b.servicos.filter(s => s.ativo && servicoIds.includes(s.id));
  if (!servs.length) throw new ErroApi('Escolha pelo menos um serviço.', 'sem_servico');
  const profissional = b.profissionais.find(p => p.id === profissionalId);
  if (!profissional || !fazTodosOsServicos(profissional, servs.map(s => s.id))) throw new ErroApi('Escolha a profissional.', 'sem_profissional');
  const ocupados = periodosOcupados(b.agendamentos, b.bloqueios, profissional.id);
  const horarios = gerarHorarios({ config: b.config, profissional, isoDiaTexto, duracaoMinutos: duracaoServicos(servs), ocupados });
  if (cliente?.restrita) return horarios.map(hh => ({ hora: hh.hora, livre: false }));
  return horarios;
}

/** Cria a reserva e o Pix do sinal. O horário fica segurado até o Pix vencer. */
export async function criarReserva({ servicoIds, profissionalId, isoDiaTexto, horaTexto }) {
  await esperar(400);
  const b = lerBanco();
  const { cliente } = clienteDaSessao(b);
  if (!cliente) throw new ErroApi('Complete seu cadastro para continuar.', 'sem_cadastro');
  const servs = b.servicos.filter(s => s.ativo && servicoIds.includes(s.id));
  if (!servs.length) throw new ErroApi('Escolha pelo menos um serviço.', 'sem_servico');

  const profissional = b.profissionais.find(p => p.id === profissionalId);
  if (!profissional || !fazTodosOsServicos(profissional, servs.map(s => s.id))) throw new ErroApi('Essa profissional não faz o serviço escolhido.', 'profissional_invalida');

  const inicio = juntarDiaHora(isoDiaTexto, horaTexto);
  const duracao = duracaoServicos(servs);
  const ocupados = periodosOcupados(b.agendamentos, b.bloqueios, profissional.id);
  // Confere DE NOVO na hora de salvar: alguém pode ter pego o horário nesse meio-tempo
  const livre = !cliente.restrita && horarioEstaLivre({ config: b.config, profissional, inicio, duracaoMinutos: duracao, ocupados });
  if (!livre) throw new ErroApi('Esse horário acabou de ficar indisponível. Escolha outro.', 'horario_ocupado');

  // O valor é calculado aqui ("no servidor"), nunca aceito pronto da tela
  const total = totalServicos(servs, profissional);
  const sinal = calcularSinal(total, b.config.sinalPercentual);
  const agendamento = {
    id: novoId('ag'), clienteId: cliente.id, servicoIds: servs.map(s => s.id), profissionalId: profissional.id,
    itens: servs.map(sv => ({ servicoId: sv.id, nome: sv.nome, preco: precoServico(sv, profissional) })), adicionais: [],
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
// PAINEL (DONA E PROFISSIONAIS)
// ==========================================================

/**
 * SIMULADO: login de demonstração.
 * No real: o servidor guarda só o HASH da senha (bcrypt/argon2),
 * limita tentativas e devolve um cookie de sessão seguro (HttpOnly).
 * Esconder páginas no navegador NÃO protege nada; quem protege é o servidor,
 * recusando dados para quem não tem permissão (é isso que as funções
 * exigirLogin/exigirDona abaixo representam).
 */
export const LOGINS_DEMONSTRACAO = [
  { usuario: 'mery', senha: 'mery2026', quem: 'Mery (dona, acesso total)' },
  { usuario: 'ana', senha: 'ana2026', quem: 'Ana (profissional, só a agenda dela)' }
];

export async function entrarPainel(usuario, senha) {
  await esperar(400);
  const b = lerBanco();
  const p = b.profissionais.find(x => x.usuario === String(usuario || '').trim().toLowerCase());
  // Mesma mensagem para usuário ou senha errados: não dá pista do que existe
  if (!p || p.senhaDemo !== senha) throw new ErroApi('Usuário ou senha incorretos.', 'login_invalido');
  if (!p.ativo) throw new ErroApi('Seu acesso está desativado. Fale com a Mery.', 'inativa');
  sessionStorage.setItem(CHAVE_SESSAO_PAINEL, JSON.stringify({ profissionalId: p.id, em: Date.now() }));
  return { papel: p.papel };
}

function sessaoPainel() {
  try { return JSON.parse(sessionStorage.getItem(CHAVE_SESSAO_PAINEL)); } catch { return null; }
}
export function estaLogada() { return !!sessaoPainel()?.profissionalId; }
export async function sairPainel() { sessionStorage.removeItem(CHAVE_SESSAO_PAINEL); }

/** Quem está logada agora. Devolve null se ninguém. */
export async function usuarioAtual() {
  const s = sessaoPainel();
  if (!s) return null;
  const p = lerBanco().profissionais.find(x => x.id === s.profissionalId && x.ativo);
  return p ? { ...perfilPublico(p), usuario: p.usuario } : null;
}

/** Qualquer pessoa logada (dona ou profissional) */
function exigirLogin(b) {
  const s = sessaoPainel();
  const p = s && b.profissionais.find(x => x.id === s.profissionalId && x.ativo);
  if (!p) throw new ErroApi('Faça login para continuar.', 'sem_login');
  return { eu: p, ehDona: p.papel === 'dona' };
}

/** Só a dona (acesso total) */
function exigirDona(b = lerBanco()) {
  const { eu, ehDona } = exigirLogin(b);
  if (!ehDona) throw new ErroApi('Só a dona tem acesso a essa parte.', 'sem_permissao');
  return eu;
}

/** Profissional só mexe no que é dela; a dona mexe em tudo */
function exigirAcessoAoAgendamento(b, a) {
  const { eu, ehDona } = exigirLogin(b);
  if (!a || (!ehDona && a.profissionalId !== eu.id)) throw new ErroApi('Agendamento não encontrado.', 'nao_encontrado');
}

/** Cada pessoa troca a própria foto de perfil */
export async function atualizarMinhaFoto(imagem) {
  await esperar(300);
  const b = lerBanco();
  const { eu } = exigirLogin(b);
  if (imagem !== null && !String(imagem).startsWith('data:image/jpeg')) throw new ErroApi('Foto inválida.');
  eu.foto = imagem;
  gravarBanco(b);
  return perfilPublico(eu);
}

// ---------- Configurações do studio ----------
export async function obterConfig() {
  await esperar(60);
  return copia(lerBanco().config);
}

export async function salvarConfig(novaConfig) {
  await esperar();
  const b = lerBanco();
  exigirDona(b);
  if ('sinalPercentual' in novaConfig) {
    const pct = Number(novaConfig.sinalPercentual);
    if (!(pct >= 0 && pct <= 100)) throw new ErroApi('O sinal deve ser entre 0 e 100%.');
  }
  if (typeof novaConfig.mensagemDivulgacao === 'string') novaConfig.mensagemDivulgacao = novaConfig.mensagemDivulgacao.slice(0, 600);
  delete novaConfig.horarios; // horários agora são de cada profissional
  b.config = { ...b.config, ...novaConfig, endereco: { ...b.config.endereco, ...(novaConfig.endereco || {}) } };
  gravarBanco(b);
  return copia(b.config);
}

// ---------- Profissionais ----------
/** Lista para o painel. A profissional comum só enxerga ela mesma. */
export async function listarProfissionais({ incluirInativas = false } = {}) {
  await esperar(80);
  const b = lerBanco();
  const { eu, ehDona } = exigirLogin(b);
  const lista = ehDona ? b.profissionais : b.profissionais.filter(p => p.id === eu.id);
  return lista.filter(p => incluirInativas || p.ativo).map(p => ({
    ...perfilPublico(p), horarios: copia(p.horarios),
    usuario: ehDona ? p.usuario : undefined
  }));
}

const NOMES_DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

export async function salvarProfissional(dados) {
  await esperar(250);
  const b = lerBanco();
  exigirDona(b);
  const erro = validarNome(dados.nome);
  if (erro) throw new ErroApi(erro);
  const usuario = String(dados.usuario || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,20}$/.test(usuario)) throw new ErroApi('Usuário: de 3 a 20 letras minúsculas ou números, sem espaço.');
  if (b.profissionais.some(p => p.usuario === usuario && p.id !== dados.id)) throw new ErroApi('Esse usuário já existe.');
  const servicoIds = (dados.servicoIds || []).filter(id => b.servicos.some(s => s.id === id));
  if (!servicoIds.length) throw new ErroApi('Marque pelo menos um serviço que ela faz.');
  const horarios = {};
  for (let d = 0; d <= 6; d++) {
    const h = dados.horarios?.[d] || null;
    const erroDia = validarExpediente(NOMES_DIAS[d], h);
    if (erroDia) throw new ErroApi(erroDia);
    horarios[d] = h ? { abre: h.abre, fecha: h.fecha, intervalo: h.intervalo?.inicio ? { inicio: h.intervalo.inicio, fim: h.intervalo.fim } : null } : null;
  }
  if (!Object.values(horarios).some(Boolean)) throw new ErroApi('Marque pelo menos um dia de atendimento.');

  const existente = dados.id ? b.profissionais.find(p => p.id === dados.id) : null;
  const senha = String(dados.senha || '');
  if (!existente && senha.length < 6) throw new ErroApi('Crie uma senha com pelo menos 6 caracteres.');
  if (existente && senha && senha.length < 6) throw new ErroApi('A nova senha precisa ter pelo menos 6 caracteres.');

  // Preço próprio por serviço (vazio = usa o preço padrão do serviço)
  const precos = {};
  for (const id of servicoIds) {
    const v = dados.precos?.[id];
    if (v === undefined || v === null || v === '') continue;
    const erroPreco = validarPreco(v);
    if (erroPreco) throw new ErroApi(`${b.servicos.find(x => x.id === id)?.nome}: ${erroPreco}`);
    precos[id] = centavos(v);
  }
  // Cor do cartão: só aceita as opções da lista (servidor também deve validar)
  const limpo = { nome: dados.nome.trim(), usuario, servicoIds, horarios, precos, cor: corValida(dados.cor) };
  if (dados.foto !== undefined) limpo.foto = dados.foto;
  if (senha) limpo.senhaDemo = senha; // SIMULADO: no real o servidor guarda só o hash
  if (existente) {
    if (existente.papel === 'dona') limpo.servicoIds = servicoIds; // a dona pode escolher os dela também
    Object.assign(existente, limpo);
  } else {
    b.profissionais.push({ id: novoId('p'), papel: 'profissional', ativo: true, foto: null, ...limpo });
  }
  gravarBanco(b);
}

export async function alternarProfissional(id) {
  await esperar(150);
  const b = lerBanco();
  exigirDona(b);
  const p = b.profissionais.find(x => x.id === id);
  if (!p) throw new ErroApi('Profissional não encontrada.');
  if (p.papel === 'dona') throw new ErroApi('A conta da dona não pode ser desativada.');
  p.ativo = !p.ativo;
  gravarBanco(b);
  return p.ativo;
}

// ---------- Agenda ----------
/** A dona vê todas (ou filtra); a profissional vê só a própria agenda */
export async function listarAgendamentos({ deIso, ateIso, profissionalId = null }) {
  await esperar();
  const b = lerBanco();
  const { eu, ehDona } = exigirLogin(b);
  const filtro = ehDona ? profissionalId : eu.id;
  const de = diaParaData(deIso);
  const ate = new Date(diaParaData(ateIso).getTime() + 86400000);
  return b.agendamentos
    .filter(a => new Date(a.inicio) >= de && new Date(a.inicio) < ate)
    .filter(a => !filtro || a.profissionalId === filtro)
    .sort((x, y) => new Date(x.inicio) - new Date(y.inicio))
    .map(a => montarAgendamento(b, a));
}

export async function obterAgendamento(id) {
  await esperar(80);
  const b = lerBanco();
  const a = b.agendamentos.find(x => x.id === id);
  exigirAcessoAoAgendamento(b, a);
  const pend = pendenciasDaCliente(b, a.clienteId).filter(x => x.id !== a.id);
  return { ...montarAgendamento(b, a), outrasPendencias: centavos(pend.reduce((t, x) => t + x.valor, 0)) };
}

export async function registrarPagamento(id, { metodo, valor }) {
  await esperar(300);
  const b = lerBanco();
  const a = b.agendamentos.find(x => x.id === id);
  exigirAcessoAoAgendamento(b, a);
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
  await esperar(200);
  const permitidos = ['confirmado', 'concluido', 'cancelado', 'faltou'];
  if (!permitidos.includes(status)) throw new ErroApi('Status inválido.');
  const b = lerBanco();
  const a = b.agendamentos.find(x => x.id === id);
  exigirAcessoAoAgendamento(b, a);
  a.status = status;
  gravarBanco(b);
  return montarAgendamento(b, a);
}

/** Lista simples de clientes para escolher no encaixe (dona e profissionais) */
export async function listarClientesParaEncaixe() {
  await esperar(60);
  const b = lerBanco();
  exigirLogin(b);
  return b.clientes.map(c => ({ id: c.id, nome: c.nome })).sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));
}

/**
 * ENCAIXE: a dona (ou a profissional, na própria agenda) coloca a cliente
 * no horário que quiser, SEM sinal. Tudo é pago no fechamento.
 * Se o horário bater com outro atendimento, intervalo ou bloqueio, o sistema
 * avisa (erro 'conflito'); se ela confirmar, chamamos de novo com forcar = true.
 */
export async function criarEncaixe({ clienteId, novaCliente, servicoIds, profissionalId, isoDiaTexto, horaTexto, forcar = false }) {
  await esperar(300);
  const b = lerBanco();
  const { eu, ehDona } = exigirLogin(b);
  const profissional = b.profissionais.find(p => p.id === (ehDona ? profissionalId : eu.id) && p.ativo);
  if (!profissional) throw new ErroApi('Escolha a profissional.');
  const servs = b.servicos.filter(s => servicoIds.includes(s.id));
  if (!servs.length) throw new ErroApi('Escolha pelo menos um serviço.');
  if (!fazTodosOsServicos(profissional, servs.map(s => s.id))) throw new ErroApi(`${primeiroNome(profissional.nome)} não faz um dos serviços escolhidos.`);
  if (!isoDiaTexto || !horaTexto) throw new ErroApi('Escolha o dia e a hora.');

  // Cliente: uma já cadastrada ou uma nova, só com nome (WhatsApp é opcional)
  let cliente = b.clientes.find(c => c.id === clienteId);
  if (!cliente) {
    const nome = String(novaCliente?.nome || '').trim();
    const erroNome = validarNome(nome);
    if (erroNome) throw new ErroApi(erroNome === 'Informe o nome completo.' ? 'Escolha a cliente ou digite o nome dela.' : erroNome);
    const tel = soNumeros(novaCliente?.telefone);
    if (tel) {
      const erroTel = validarTelefone(tel);
      if (erroTel) throw new ErroApi(erroTel);
      if (b.clientes.some(c => c.telefone === tel)) throw new ErroApi('Já existe cliente com esse WhatsApp. Escolha na lista.');
    }
    cliente = { id: novoId('cli'), nome, telefone: tel, nascimento: '', consentimentoMensagens: false,
      criadoEm: new Date().toISOString(), observacoes: '', restrita: false, restricaoMotivo: '', restricaoEm: null };
  }

  const inicio = juntarDiaHora(isoDiaTexto, horaTexto);
  const fim = new Date(inicio.getTime() + duracaoServicos(servs) * 60000);
  if (!forcar) {
    const avisos = [];
    const exp = expedienteDoDia(b.config, profissional, isoDiaTexto);
    if (!exp) avisos.push(`${primeiroNome(profissional.nome)} não atende nesse dia`);
    else {
      if (inicio < juntarDiaHora(isoDiaTexto, exp.abre) || fim > juntarDiaHora(isoDiaTexto, exp.fecha)) avisos.push('fica fora do horário de atendimento');
      if (exp.intervalo && inicio < juntarDiaHora(isoDiaTexto, exp.intervalo.fim) && juntarDiaHora(isoDiaTexto, exp.intervalo.inicio) < fim) avisos.push('pega o horário do intervalo');
    }
    const conflitos = periodosOcupados(b.agendamentos, b.bloqueios, profissional.id).filter(o => inicio < o.fim && o.inicio < fim);
    if (conflitos.length) avisos.push(`bate com ${conflitos.length} atendimento(s) ou bloqueio já marcado(s)`);
    if (avisos.length) throw new ErroApi(`Atenção: esse encaixe ${avisos.join(', ')}. Quer encaixar mesmo assim?`, 'conflito');
  }

  if (!b.clientes.includes(cliente)) b.clientes.push(cliente);
  const a = {
    id: novoId('ag'), clienteId: cliente.id, servicoIds: servs.map(s => s.id), profissionalId: profissional.id,
    inicio: inicio.toISOString(), fim: fim.toISOString(),
    itens: servs.map(sv => ({ servicoId: sv.id, nome: sv.nome, preco: precoServico(sv, profissional) })), adicionais: [],
    total: totalServicos(servs, profissional), sinal: 0, status: 'confirmado', pagamentos: [],
    criadoEm: new Date().toISOString(), pixExpiraEm: null, origem: 'encaixe'
  };
  b.agendamentos.push(a);
  registrarMensagem(b, { clienteId: cliente.id, tipo: 'confirmacao', agendamento: a });
  gravarBanco(b);
  return montarAgendamento(b, a);
}

// ---------- Bloqueios ----------
export async function listarBloqueios() {
  await esperar(80);
  const b = lerBanco();
  const { eu, ehDona } = exigirLogin(b);
  const hoje = diaParaData(isoDia(new Date()));
  return b.bloqueios
    .filter(x => new Date(x.fim) >= hoje)
    .filter(x => ehDona || !x.profissionalId || x.profissionalId === eu.id)
    .sort((x, y) => new Date(x.inicio) - new Date(y.inicio))
    .map(x => ({ ...copia(x), profissional: b.profissionais.find(p => p.id === x.profissionalId)?.nome || 'Studio todo' }));
}

/** profissionalId vazio = bloqueia o studio todo (só a dona pode) */
export async function criarBloqueio({ isoDiaTexto, inicioHora, fimHora, motivo, profissionalId = null }) {
  await esperar(200);
  const b = lerBanco();
  const { eu, ehDona } = exigirLogin(b);
  const alvo = ehDona ? (profissionalId || null) : eu.id;
  if (!isoDiaTexto || !inicioHora || !fimHora) throw new ErroApi('Preencha dia e horários.');
  if (inicioHora >= fimHora) throw new ErroApi('O fim precisa ser depois do início.');
  b.bloqueios.push({
    id: novoId('blq'), profissionalId: alvo, motivo: String(motivo || '').trim().slice(0, 80) || 'Bloqueado',
    inicio: juntarDiaHora(isoDiaTexto, inicioHora).toISOString(),
    fim: juntarDiaHora(isoDiaTexto, fimHora).toISOString()
  });
  gravarBanco(b);
}

export async function removerBloqueio(id) {
  await esperar(150);
  const b = lerBanco();
  const { eu, ehDona } = exigirLogin(b);
  const x = b.bloqueios.find(y => y.id === id);
  if (!x || (!ehDona && x.profissionalId !== eu.id)) throw new ErroApi('Bloqueio não encontrado.');
  b.bloqueios = b.bloqueios.filter(y => y.id !== id);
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
      const pendente = centavos(pendenciasDaCliente(b, c.id).reduce((t, x) => t + x.valor, 0));
      return { ...copia(c), visitas: concluidos.length, ultimaVisita: ultimo?.inicio || null, faltas: ags.filter(a => a.status === 'faltou').length, pendente };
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
  const pendencias = pendenciasDaCliente(b, id);
  return { ...copia(c), historico, gasto, pendencias, pendente: centavos(pendencias.reduce((t, x) => t + x.valor, 0)) };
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
  // Foto do serviço: undefined = não mexe; null = remove; texto = nova foto (já reduzida)
  if (dados.foto !== undefined) {
    if (dados.foto !== null && !String(dados.foto).startsWith('data:image/jpeg')) throw new ErroApi('Foto inválida.');
    limpo.foto = dados.foto;
  }
  if (dados.id) {
    Object.assign(b.servicos.find(s => s.id === dados.id), limpo);
  } else {
    const novo = { id: novoId('srv'), ativo: true, icone: 'estrela', foto: null, ...limpo };
    b.servicos.push(novo);
    // Serviço novo já entra na lista da dona; para as outras, ela marca em Profissionais
    b.profissionais.filter(p => p.papel === 'dona').forEach(p => p.servicoIds.push(novo.id));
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
  const limpo = {
    nome: dados.nome.trim(), preco: centavos(dados.preco), estoque,
    categoria: String(dados.categoria || '').trim().slice(0, 30) || 'Outros',
    descricao: String(dados.descricao || '').trim().slice(0, 200)
  };
  // Foto: undefined = não mexe · null = remove · texto = nova foto (já reduzida)
  if (dados.foto !== undefined) {
    if (dados.foto !== null && !String(dados.foto).startsWith('data:image/jpeg')) throw new ErroApi('Foto inválida.');
    limpo.foto = dados.foto;
  }
  if (dados.id) Object.assign(b.produtos.find(p => p.id === dados.id), limpo);
  else b.produtos.push({ id: novoId('pr'), ativo: true, foto: null, ...limpo });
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

// ---------- Adicionais e pendências ----------
/**
 * ADICIONAL: valor extra lançado no fechamento (unha quebrada, reparo...).
 * Soma no total do atendimento.
 */
export async function adicionarAdicional(id, { descricao, valor }) {
  await esperar(200);
  const b = lerBanco();
  const a = b.agendamentos.find(x => x.id === id);
  exigirAcessoAoAgendamento(b, a);
  const erro = validarTextoObrigatorio(descricao, 'a descrição', 80) || validarPreco(valor);
  if (erro) throw new ErroApi(erro);
  if (['cancelado', 'faltou', 'expirado'].includes(a.status)) throw new ErroApi('Esse atendimento não está mais aberto.');
  const v = centavos(valor);
  a.adicionais = a.adicionais || [];
  a.adicionais.push({ id: novoId('ad'), descricao: descricao.trim(), valor: v, em: new Date().toISOString() });
  a.total = centavos(a.total + v);
  if (a.status === 'concluido' && faltaPagar(a) > 0) { /* continua concluído, agora com pendência */ }
  gravarBanco(b);
  return montarAgendamento(b, a);
}

export async function removerAdicional(id, adicionalId) {
  await esperar(150);
  const b = lerBanco();
  const a = b.agendamentos.find(x => x.id === id);
  exigirAcessoAoAgendamento(b, a);
  const ad = (a.adicionais || []).find(x => x.id === adicionalId);
  if (!ad) throw new ErroApi('Adicional não encontrado.');
  if (faltaPagar(a) < ad.valor) throw new ErroApi('Esse valor já foi pago e não pode ser removido.');
  a.adicionais = a.adicionais.filter(x => x.id !== adicionalId);
  a.total = centavos(a.total - ad.valor);
  gravarBanco(b);
  return montarAgendamento(b, a);
}

/** Fecha o atendimento mesmo faltando pagar: o que falta vira PENDÊNCIA */
export async function concluirComPendencia(id) {
  await esperar(200);
  const b = lerBanco();
  const a = b.agendamentos.find(x => x.id === id);
  exigirAcessoAoAgendamento(b, a);
  if (!['confirmado', 'pendente'].includes(a.status)) throw new ErroApi('Esse atendimento não está aberto.');
  a.status = 'concluido';
  gravarBanco(b);
  return montarAgendamento(b, a);
}

/** Tudo que uma cliente está devendo (atendimentos e compras da loja) */
function pendenciasDaCliente(b, clienteId) {
  return listaDePendencias(b).filter(x => x.clienteId === clienteId);
}

function listaDePendencias(b) {
  const lista = [];
  for (const a of b.agendamentos) {
    if (a.status !== 'concluido' || faltaPagar(a) <= 0) continue;
    lista.push({
      tipo: 'atendimento', id: a.id, clienteId: a.clienteId, data: a.inicio, valor: faltaPagar(a), total: a.total,
      descricao: b.servicos.filter(s => a.servicoIds.includes(s.id)).map(s => s.nome).join(' + ') +
        ((a.adicionais || []).length ? ` + ${a.adicionais.map(x => x.descricao).join(', ')}` : '')
    });
  }
  for (const v of b.vendas) {
    const falta = faltaVenda(v);
    if (v.status !== 'ativa' || falta <= 0) continue;
    lista.push({ tipo: 'venda', id: v.id, clienteId: v.clienteId, data: v.em, valor: falta, total: v.total,
      descricao: 'Loja: ' + v.itens.map(i => `${i.qtd}× ${i.nome}`).join(', ') });
  }
  return lista;
}

/** Tela de Pendências (só a dona) */
export async function listarPendencias() {
  await esperar(100);
  const b = lerBanco();
  exigirDona(b);
  return listaDePendencias(b)
    .map(x => {
      const c = b.clientes.find(y => y.id === x.clienteId);
      return { ...x, cliente: c ? { id: c.id, nome: c.nome, telefone: c.telefone } : null };
    })
    .sort((x, y) => new Date(x.data) - new Date(y.data));
}

/** Quantas pendências existem (para o número vermelho no menu) */
export function contarPendencias() {
  try {
    const b = lerBanco();
    return listaDePendencias(b).length;
  } catch { return 0; }
}

// ---------- Loja: vendas ----------
const faltaVenda = (v) => Math.max(0, centavos(v.total - (v.pagamentos || []).reduce((t, p) => t + p.valor, 0)));

function montarVenda(b, v) {
  const c = b.clientes.find(x => x.id === v.clienteId);
  return { ...copia(v), cliente: c ? { id: c.id, nome: c.nome } : null, faltaPagar: faltaVenda(v) };
}

/**
 * Registra uma venda da loja (só a dona).
 * itens: [{ produtoId, qtd }] · metodo: 'pix' | 'dinheiro' | 'cartao'
 * pendente: true = a cliente leva e paga depois (precisa escolher a cliente)
 */
export async function registrarVenda({ itens, clienteId = null, agendamentoId = null, metodo = 'pix', pendente = false }) {
  await esperar(300);
  const b = lerBanco();
  exigirDona(b);
  const limpos = (itens || []).map(i => ({ produtoId: i.produtoId, qtd: Number(i.qtd) })).filter(i => i.qtd > 0);
  if (!limpos.length) throw new ErroApi('Escolha pelo menos um produto.');
  const cliente = clienteId ? b.clientes.find(c => c.id === clienteId) : null;
  if (clienteId && !cliente) throw new ErroApi('Cliente não encontrada.');
  if (pendente && !cliente) throw new ErroApi('Para deixar pendente, escolha a cliente.');
  // Confere o estoque de tudo ANTES de baixar qualquer coisa
  const itensVenda = limpos.map(i => {
    const p = b.produtos.find(x => x.id === i.produtoId);
    if (!p) throw new ErroApi('Produto não encontrado.');
    if (!Number.isInteger(i.qtd)) throw new ErroApi('Quantidade inválida.');
    if (i.qtd > p.estoque) throw new ErroApi(`${p.nome}: só ${p.estoque} em estoque.`);
    return { produtoId: p.id, nome: p.nome, preco: p.preco, qtd: i.qtd };
  });
  itensVenda.forEach(i => { b.produtos.find(x => x.id === i.produtoId).estoque -= i.qtd; });
  const total = centavos(itensVenda.reduce((t, i) => t + i.preco * i.qtd, 0));
  const agora = new Date().toISOString();
  const venda = {
    id: novoId('vd'), itens: itensVenda, total, clienteId: cliente?.id || null, agendamentoId: agendamentoId || null,
    pagamentos: pendente ? [] : [{ valor: total, metodo, em: agora }], status: 'ativa', em: agora
  };
  b.vendas.push(venda);
  gravarBanco(b);
  return montarVenda(b, venda);
}

export async function listarVendas({ deIso, ateIso, agendamentoId = null } = {}) {
  await esperar(80);
  const b = lerBanco();
  exigirDona(b);
  const de = deIso ? diaParaData(deIso) : new Date(0);
  const ate = ateIso ? new Date(diaParaData(ateIso).getTime() + 86400000) : new Date(8.64e15);
  return b.vendas
    .filter(v => new Date(v.em) >= de && new Date(v.em) < ate)
    .filter(v => !agendamentoId || v.agendamentoId === agendamentoId)
    .sort((x, y) => new Date(y.em) - new Date(x.em))
    .map(v => montarVenda(b, v));
}

/** Cancela a venda e devolve os produtos ao estoque */
export async function cancelarVenda(id) {
  await esperar(200);
  const b = lerBanco();
  exigirDona(b);
  const v = b.vendas.find(x => x.id === id);
  if (!v || v.status !== 'ativa') throw new ErroApi('Venda não encontrada.');
  v.status = 'cancelada';
  v.itens.forEach(i => { const p = b.produtos.find(x => x.id === i.produtoId); if (p) p.estoque += i.qtd; });
  gravarBanco(b);
}

export async function receberVenda(id, { metodo, valor }) {
  await esperar(250);
  const b = lerBanco();
  exigirDona(b);
  const v = b.vendas.find(x => x.id === id);
  if (!v || v.status !== 'ativa') throw new ErroApi('Venda não encontrada.');
  const falta = faltaVenda(v);
  const valorFinal = centavos(valor ?? falta);
  if (!(valorFinal > 0)) throw new ErroApi('Informe um valor maior que zero.');
  if (valorFinal > falta) throw new ErroApi(`O valor passa do que falta (${moeda(falta)}).`);
  v.pagamentos.push({ valor: valorFinal, metodo, em: new Date().toISOString() });
  gravarBanco(b);
  return montarVenda(b, v);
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

  // Recebido = pagamentos de atendimentos + pagamentos de vendas da loja
  const pagamentosAtend = b.agendamentos.flatMap(a => a.pagamentos).filter(p => noPeriodo(p.em));
  const vendasAtivas = b.vendas.filter(v => v.status === 'ativa');
  const pagamentosVendas = vendasAtivas.flatMap(v => v.pagamentos).filter(p => noPeriodo(p.em));
  const pagamentos = [...pagamentosAtend, ...pagamentosVendas];
  const recebido = centavos(pagamentos.reduce((s, p) => s + p.valor, 0));
  const recebidoServicos = centavos(pagamentosAtend.reduce((s, p) => s + p.valor, 0));
  const recebidoLoja = centavos(pagamentosVendas.reduce((s, p) => s + p.valor, 0));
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

  const porProfissional = b.profissionais.map(p => {
    const dela = concluidos.filter(a => a.profissionalId === p.id);
    return { nome: p.nome, atendimentos: dela.length, valor: centavos(dela.reduce((s, a) => s + a.total, 0)) };
  }).filter(x => x.atendimentos > 0 || b.profissionais.length > 1);

  // Loja no período
  const vendasPeriodo = vendasAtivas.filter(v => noPeriodo(v.em));
  const contagemProdutos = {};
  vendasPeriodo.forEach(v => v.itens.forEach(i => { contagemProdutos[i.nome] = (contagemProdutos[i.nome] || 0) + i.qtd; }));
  const loja = {
    vendas: vendasPeriodo.length,
    valor: centavos(vendasPeriodo.reduce((t, v) => t + v.total, 0)),
    itens: vendasPeriodo.reduce((t, v) => t + v.itens.reduce((q, i) => q + i.qtd, 0), 0),
    maisVendidos: Object.entries(contagemProdutos).map(([nome, qtd]) => ({ nome, qtd })).sort((x, y) => y.qtd - x.qtd).slice(0, 5)
  };
  // Pendências em aberto (não depende do período: é o que está devendo hoje)
  const pendencias = listaDePendencias(b);
  const pendente = { quantidade: pendencias.length, valor: centavos(pendencias.reduce((t, x) => t + x.valor, 0)) };

  return {
    recebido, recebidoServicos, recebidoLoja, loja, pendente,
    porMetodo, aReceber, sinaisRetidos, porProfissional,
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
  sessionStorage.removeItem(CHAVE_SESSAO_PAINEL);
  lerBanco();
}
