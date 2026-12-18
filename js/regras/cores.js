// ==========================================================
// CORES DAS PROFISSIONAIS
// Cada profissional escolhe um tom delicado para o próprio cartão.
// As cores ficam AQUI e no CSS (.tema-*). O servidor só aceita
// valores desta lista (nada de cor livre digitada).
// ==========================================================
export const CORES_PROFISSIONAL = [
  { valor: 'rosa', texto: 'Rosa' },
  { valor: 'lilas', texto: 'Lilás' },
  { valor: 'azul', texto: 'Azulzinho' },
  { valor: 'menta', texto: 'Verde menta' },
  { valor: 'pessego', texto: 'Pêssego' },
  { valor: 'areia', texto: 'Areia' },
  { valor: 'cinza', texto: 'Cinza' }
];

/** Garante uma cor válida (qualquer coisa estranha vira rosa) */
export function corValida(cor) {
  return CORES_PROFISSIONAL.some(c => c.valor === cor) ? cor : 'rosa';
}
