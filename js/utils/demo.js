// ==========================================================
// DEMO — faixa "Versão de demonstração" no topo das páginas.
// Quando o sistema for para produção, basta não chamar esta função.
// ==========================================================
import { h, confirmar } from './dom.js';
import * as api from '../api/index.js';

export function mostrarFaixaDemo() {
  const faixa = h('div', { class: 'faixa-demo', role: 'note' },
    'Versão de demonstração · dados fictícios',
    h('button', {
      type: 'button',
      onclick: async () => {
        const ok = await confirmar('Restaurar demonstração',
          'Isso apaga tudo que foi feito nos testes e volta aos dados fictícios iniciais.', 'Restaurar', true);
        if (ok) { await api.restaurarDemonstracao(); location.reload(); }
      }
    }, 'Restaurar dados')
  );
  document.body.prepend(faixa);
}
