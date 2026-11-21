// ==========================================================
// FORMATO — transforma dados "crus" em texto bonito para a tela.
// Nada aqui altera dados: só recebe e devolve texto.
// ==========================================================

const formatadorMoeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** 149.99 -> "R$ 149,99" */
export function moeda(valor) {
  return formatadorMoeda.format(Number(valor) || 0);
}

/** Arredonda dinheiro em centavos (evita 0.1 + 0.2 = 0.30000000000000004) */
export function centavos(valor) {
  return Math.round((Number(valor) || 0) * 100) / 100;
}

const DIAS_CURTOS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const DIAS_LONGOS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export const diaSemanaCurto = (d) => DIAS_CURTOS[d.getDay()];
export const diaSemanaLongo = (d) => DIAS_LONGOS[d.getDay()];
export const nomeMes = (d) => MESES[d.getMonth()];

/** Date -> "2026-11-20" (no fuso do celular, não em UTC) */
export function isoDia(data) {
  const d = new Date(data);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** "2026-11-20" -> Date à meia-noite local */
export function diaParaData(isoDiaTexto) {
  const [a, m, d] = isoDiaTexto.split('-').map(Number);
  return new Date(a, m - 1, d);
}

/** "2026-11-20" + "15:30" -> Date */
export function juntarDiaHora(isoDiaTexto, horaTexto) {
  const d = diaParaData(isoDiaTexto);
  const [h, min] = horaTexto.split(':').map(Number);
  d.setHours(h, min, 0, 0);
  return d;
}

/** Date -> "15:30" */
export function hora(data) {
  const d = new Date(data);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Date -> "20/11" */
export function dataCurta(data) {
  const d = new Date(data);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Date -> "20/11/2026" */
export function dataCompleta(data) {
  return `${dataCurta(data)}/${new Date(data).getFullYear()}`;
}

/** Date -> "sexta, 20 de novembro" */
export function dataPorExtenso(data) {
  const d = new Date(data);
  return `${diaSemanaLongo(d)}, ${d.getDate()} de ${nomeMes(d)}`;
}

/** 140 -> "2h20" | 45 -> "45 min" */
export function duracao(minutos) {
  const m = Number(minutos) || 0;
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h}h${String(r).padStart(2, '0')}` : `${h}h`;
}

/** Deixa só os números: "(91) 98446-5565" -> "91984465565" */
export function soNumeros(texto) {
  return String(texto || '').replace(/\D/g, '');
}

/** "91984465565" -> "(91) 98446-5565" */
export function telefone(texto) {
  const n = soNumeros(texto);
  if (n.length === 11) return `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
  if (n.length === 10) return `(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
  return texto || '';
}

/** Máscara enquanto digita no campo de telefone */
export function aplicarMascaraTelefone(input) {
  input.addEventListener('input', () => {
    const n = soNumeros(input.value).slice(0, 11);
    let t = n;
    if (n.length > 2) t = `(${n.slice(0, 2)}) ${n.slice(2)}`;
    if (n.length > 7) t = `(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
    input.value = t;
  });
}

/** "Juliana Reis" -> "JR" */
export function iniciais(nome) {
  return String(nome || '?').trim().split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();
}

/** Primeiro nome: "Juliana Reis" -> "Juliana" */
export function primeiroNome(nome) {
  return String(nome || '').trim().split(/\s+/)[0] || '';
}
