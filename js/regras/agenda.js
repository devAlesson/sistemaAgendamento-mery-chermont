// ==========================================================
// REGRAS DA AGENDA — calcula quais horários estão livres.
//
// Cada PROFISSIONAL tem a própria agenda: dias, horário e intervalo.
// Por que fica separado das telas? Porque é REGRA DE NEGÓCIO.
// Hoje roda no navegador (demonstração). No sistema real, esta
// mesma lógica vai para o servidor, que é quem decide de verdade
// se um horário está livre (duas clientes podem tentar o mesmo
// horário ao mesmo tempo, e só o servidor enxerga as duas).
// ==========================================================
import { isoDia, juntarDiaHora, diaParaData } from '../utils/formato.js';

/** De quantos em quantos minutos os horários são oferecidos */
export const PASSO_MINUTOS = 30;

/** Status que ocupam a agenda */
const STATUS_QUE_OCUPAM = ['pendente', 'confirmado', 'concluido'];

/**
 * Expediente da profissional num dia, ou null se não trabalha.
 * Formato: { abre: '08:00', fecha: '19:00', intervalo: { inicio: '12:00', fim: '13:00' } | null }
 */
export function expedienteDoDia(config, profissional, isoDiaTexto) {
  if ((config.folgas || []).includes(isoDiaTexto)) return null; // folga do studio inteiro
  if (!profissional || profissional.ativo === false) return null;
  const diaSemana = diaParaData(isoDiaTexto).getDay();
  return profissional.horarios?.[diaSemana] || null;
}

function sobrepoe(inicioA, fimA, inicioB, fimB) {
  return inicioA < fimB && inicioB < fimA;
}

/**
 * Períodos ocupados de UMA profissional: agendamentos dela + bloqueios
 * dela + bloqueios do studio inteiro (profissionalId vazio).
 */
export function periodosOcupados(agendamentos, bloqueios, profissionalId, agora = new Date()) {
  const ocupados = [];
  for (const a of agendamentos) {
    if (a.profissionalId !== profissionalId) continue;
    if (!STATUS_QUE_OCUPAM.includes(a.status)) continue;
    // Pendente com Pix vencido não segura mais o horário
    if (a.status === 'pendente' && a.pixExpiraEm && new Date(a.pixExpiraEm) <= agora) continue;
    ocupados.push({ inicio: new Date(a.inicio), fim: new Date(a.fim) });
  }
  for (const b of bloqueios) {
    if (b.profissionalId && b.profissionalId !== profissionalId) continue;
    ocupados.push({ inicio: new Date(b.inicio), fim: new Date(b.fim) });
  }
  return ocupados;
}

/**
 * Lista os horários do dia com a informação se estão livres.
 * Um horário só é livre se:
 *  - o serviço inteiro cabe antes de fechar
 *  - não bate com o intervalo (almoço)
 *  - não bate com outro agendamento ou bloqueio
 *  - respeita a antecedência mínima (ex.: 2h antes)
 */
export function gerarHorarios({ config, profissional, isoDiaTexto, duracaoMinutos, ocupados, agora = new Date() }) {
  const expediente = expedienteDoDia(config, profissional, isoDiaTexto);
  if (!expediente) return [];

  const abre = juntarDiaHora(isoDiaTexto, expediente.abre);
  const fecha = juntarDiaHora(isoDiaTexto, expediente.fecha);
  const periodos = [...ocupados];
  if (expediente.intervalo?.inicio && expediente.intervalo?.fim) {
    periodos.push({ inicio: juntarDiaHora(isoDiaTexto, expediente.intervalo.inicio), fim: juntarDiaHora(isoDiaTexto, expediente.intervalo.fim) });
  }
  const limiteAntecedencia = new Date(agora.getTime() + (config.antecedenciaMinimaHoras || 0) * 3600000);
  const horarios = [];

  for (let inicio = new Date(abre); inicio < fecha; inicio = new Date(inicio.getTime() + PASSO_MINUTOS * 60000)) {
    const fim = new Date(inicio.getTime() + duracaoMinutos * 60000);
    if (fim > fecha) break; // o serviço não cabe mais até fechar
    const respeitaAntecedencia = inicio >= limiteAntecedencia;
    const conflita = periodos.some(o => sobrepoe(inicio, fim, o.inicio, o.fim));
    horarios.push({
      hora: `${String(inicio.getHours()).padStart(2, '0')}:${String(inicio.getMinutes()).padStart(2, '0')}`,
      livre: respeitaAntecedencia && !conflita
    });
  }
  return horarios;
}

/** Próximos dias que aparecem no calendário, marcando se a profissional atende */
export function proximosDias(config, profissional, agora = new Date()) {
  const dias = [];
  const total = config.diasAFrente || 30;
  for (let i = 0; i < total; i++) {
    const d = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + i);
    const iso = isoDia(d);
    dias.push({ iso, data: d, aberto: !!expedienteDoDia(config, profissional, iso) });
  }
  return dias;
}

/** Confere se um horário específico ainda está livre (usado na hora de salvar) */
export function horarioEstaLivre({ config, profissional, inicio, duracaoMinutos, ocupados, agora = new Date() }) {
  const iso = isoDia(inicio);
  const hh = `${String(inicio.getHours()).padStart(2, '0')}:${String(inicio.getMinutes()).padStart(2, '0')}`;
  return gerarHorarios({ config, profissional, isoDiaTexto: iso, duracaoMinutos, ocupados, agora })
    .some(x => x.hora === hh && x.livre);
}

/** A profissional faz TODOS os serviços escolhidos? */
export function fazTodosOsServicos(profissional, servicoIds) {
  return profissional.ativo !== false && servicoIds.every(id => profissional.servicoIds.includes(id));
}

/** Valida um expediente digitado no painel. Devolve null ou o texto do erro. */
export function validarExpediente(nomeDia, h) {
  if (!h) return null;
  if (!(h.abre < h.fecha)) return `${nomeDia}: o horário de abrir precisa ser antes do de fechar.`;
  const i = h.intervalo;
  if (i && (i.inicio || i.fim)) {
    if (!i.inicio || !i.fim) return `${nomeDia}: preencha início e fim do intervalo.`;
    if (!(i.inicio < i.fim)) return `${nomeDia}: o intervalo termina antes de começar.`;
    if (i.inicio <= h.abre || i.fim >= h.fecha) return `${nomeDia}: o intervalo precisa ficar dentro do expediente.`;
  }
  return null;
}
