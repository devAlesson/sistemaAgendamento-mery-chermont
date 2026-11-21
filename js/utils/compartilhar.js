// ==========================================================
// COMPARTILHAR — link de agendamento e área de transferência.
// ==========================================================
import { h } from './dom.js';

/**
 * Endereço da página de agendamento das clientes.
 * É calculado a partir do endereço atual, então funciona igual
 * no Live Server (127.0.0.1:5500), no GitHub Pages ou num domínio próprio.
 * Ex.: estando em .../mery-chermont/painel/link.html -> .../mery-chermont/
 */
export function urlAgendamento() {
  const raiz = location.pathname.includes('/painel/') ? '../' : './';
  return new URL(raiz, location.href).href;
}

/** Copia texto. Se o navegador bloquear, usa um plano B. */
export async function copiarTexto(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    const campoTemp = h('textarea', { style: { position: 'fixed', opacity: '0', top: '0' }, readonly: true });
    campoTemp.value = texto;
    document.body.append(campoTemp);
    campoTemp.select();
    const ok = document.execCommand('copy');
    campoTemp.remove();
    return ok;
  }
}

/** Link que abre o WhatsApp com o texto pronto (ela escolhe para quem mandar) */
export function linkWhatsApp(texto) {
  return `https://wa.me/?text=${encodeURIComponent(texto)}`;
}

/** Usa o "compartilhar" nativo do celular, se existir */
export async function compartilharNativo({ titulo, texto, url }) {
  if (!navigator.share) return false;
  try { await navigator.share({ title: titulo, text: texto, url }); return true; }
  catch { return true; } // a pessoa cancelou: não é erro
}
