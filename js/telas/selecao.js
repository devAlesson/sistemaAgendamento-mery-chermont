// ==========================================================
// SELEÇÃO — lembra quais serviços a cliente escolheu
// entre a página inicial e a página de agendamento.
// Usa sessionStorage: some quando a aba do navegador fecha.
// ==========================================================
const CHAVE = 'mc_selecao_servicos';

export function lerSelecao() {
  try {
    const ids = JSON.parse(sessionStorage.getItem(CHAVE));
    return Array.isArray(ids) ? ids.filter(x => typeof x === 'string') : [];
  } catch { return []; }
}

export function salvarSelecao(ids) {
  sessionStorage.setItem(CHAVE, JSON.stringify(ids));
}

export function limparSelecao() {
  sessionStorage.removeItem(CHAVE);
}
