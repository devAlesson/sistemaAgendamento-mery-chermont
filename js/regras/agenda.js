// ==========================================================
// REGRAS DA AGENDA — calcula quais horários estão livres.
//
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

/** Horário de funcionamento de um dia, ou null se fechado */
export function expedienteDoDia(config, isoDiaTexto) {
  if ((config.folgas || []).includes(isoDiaTexto)) return null;
  const diaSemana = diaParaData(isoDiaTexto).getDay();
  return config.horarios?.[diaSemana] || null;
}

function sobrepoe(inicioA, fimA, inicioB, fimB) {
  return inicioA < fimB && inicioB < fimA;
}

/** Junta agendamentos ativos + bloqueios em uma lista de períodos ocupados */
export function periodosOcupados(agendamentos, bloqueios, agora = new Date()) {
  const ocupados = [];
  for (const a of agendamentos) {
    if (!STATUS_QUE_OCUPAM.includes(a.status)) continue;
    // Pendente com Pix vencido não segura mais o horário
    if (a.status === 'pendente' && a.pixExpiraEm && new Date(a.pixExpiraEm) <= agora) continue;
    ocupados.push({ inicio: new Date(a.inicio), fim: new Date(a.fim) });
  }
  for (const b of bloqueios) ocupados.push({ inicio: new Date(b.inicio), fim: new Date(b.fim) });
  return ocupados;
}

/**
 * Lista os horários do dia com a informação se estão livres.
 * Um horário só é livre se:
 *  - o serviço inteiro cabe antes de fechar
 *  - não bate com outro agendamento ou bloqueio
 *  - respeita a antecedência mínima (ex.: 2h antes)
 */
export function gerarHorarios({ config, isoDiaTexto, duracaoMinutos, ocupados, agora = new Date() }) {
  const expediente = expedienteDoDia(config, isoDiaTexto);
  if (!expediente) return [];

  const abre = juntarDiaHora(isoDiaTexto, expediente.abre);
  const fecha = juntarDiaHora(isoDiaTexto, expediente.fecha);
  const limiteAntecedencia = new Date(agora.getTime() + (config.antecedenciaMinimaHoras || 0) * 3600000);
  const horarios = [];

  for (let inicio = new Date(abre); inicio < fecha; inicio = new Date(inicio.getTime() + PASSO_MINUTOS * 60000)) {
    const fim = new Date(inicio.getTime() + duracaoMinutos * 60000);
    const cabeNoExpediente = fim <= fecha;
    const respeitaAntecedencia = inicio >= limiteAntecedencia;
    const conflita = ocupados.some(o => sobrepoe(inicio, fim, o.inicio, o.fim));
    horarios.push({
      hora: `${String(inicio.getHours()).padStart(2, '0')}:${String(inicio.getMinutes()).padStart(2, '0')}`,
      livre: cabeNoExpediente && respeitaAntecedencia && !conflita
    });
  }
  // Não mostra horários que nem cabem o serviço no fim do dia
  return horarios.filter(hh => {
    const fim = new Date(juntarDiaHora(isoDiaTexto, hh.hora).getTime() + duracaoMinutos * 60000);
    return fim <= fecha;
  });
}

/** Lista os próximos dias que podem ser escolhidos no calendário */
export function proximosDias(config, agora = new Date()) {
  const dias = [];
  const total = config.diasAFrente || 30;
  for (let i = 0; i < total; i++) {
    const d = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + i);
    const iso = isoDia(d);
    dias.push({ iso, data: d, aberto: !!expedienteDoDia(config, iso) });
  }
  return dias;
}

/** Confere se um horário específico ainda está livre (usado na hora de salvar) */
export function horarioEstaLivre({ config, inicio, duracaoMinutos, ocupados, agora = new Date() }) {
  const iso = isoDia(inicio);
  const hh = `${String(inicio.getHours()).padStart(2, '0')}:${String(inicio.getMinutes()).padStart(2, '0')}`;
  return gerarHorarios({ config, isoDiaTexto: iso, duracaoMinutos, ocupados, agora })
    .some(x => x.hora === hh && x.livre);
}
