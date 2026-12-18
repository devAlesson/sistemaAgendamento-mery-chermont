// ==========================================================
// DOM — ajudantes para criar elementos na tela com segurança.
//
// REGRA DE SEGURANÇA DO PROJETO:
// Todo texto que vem de dados (nome de cliente, descrição, etc.)
// entra na tela como TEXTO (textContent), nunca como HTML (innerHTML).
// Assim, se alguém digitar "<script>" no nome, aparece como texto
// e não vira código rodando no navegador (ataque chamado XSS).
// ==========================================================

/**
 * Cria um elemento. Exemplo:
 *   h('button', { class: 'btn', onclick: salvar }, 'Salvar')
 * - atributos que começam com "on" viram eventos
 * - filhos podem ser texto, elementos, arrays ou null (ignorado)
 */
export function h(tag, atributos = {}, ...filhos) {
  const el = document.createElement(tag);
  for (const [chave, valor] of Object.entries(atributos || {})) {
    if (valor === null || valor === undefined || valor === false) continue;
    if (chave.startsWith('on') && typeof valor === 'function') {
      el.addEventListener(chave.slice(2).toLowerCase(), valor);
    } else if (chave === 'class') {
      el.className = valor;
    } else if (chave === 'style' && typeof valor === 'object') {
      Object.assign(el.style, valor);
    } else if (chave === 'dataset') {
      Object.assign(el.dataset, valor);
    } else if (valor === true) {
      el.setAttribute(chave, '');
    } else {
      el.setAttribute(chave, String(valor));
    }
  }
  adicionarFilhos(el, filhos);
  return el;
}

function adicionarFilhos(el, filhos) {
  for (const filho of filhos.flat(Infinity)) {
    if (filho === null || filho === undefined || filho === false) continue;
    el.append(filho instanceof Node ? filho : document.createTextNode(String(filho)));
  }
}

/** Atalho para document.querySelector */
export const $ = (seletor, raiz = document) => raiz.querySelector(seletor);

/** Troca todo o conteúdo de um elemento pelos novos filhos */
export function preencher(el, ...filhos) {
  el.replaceChildren();
  adicionarFilhos(el, filhos);
  return el;
}

// ---------- Ícones (SVG de traço) ----------
// Os desenhos são fixos e escritos por nós, por isso é seguro montá-los.
const ICONES = {
  voltar: '<path d="M15 6l-6 6 6 6"/>',
  seta: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  direita: '<path d="M9 6l6 6-6 6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  estrela: '<path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2z" fill="currentColor" stroke="none"/>',
  pino: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  rota: '<path d="M3 11l18-8-8 18-2-8z"/>',
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17.5 6.5h.01"/>',
  escudo: '<path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/>',
  foto: '<rect x="3" y="5" width="18" height="15" rx="3"/><circle cx="9" cy="11" r="2"/><path d="M21 17l-5-5-9 8"/>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  sacola: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
  pessoa: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
  pessoas: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-6 7-6s7 2 7 6M17 4a4 4 0 0 1 0 8M22 21c0-3-2-5-4-5.5"/>',
  whatsapp: '<path d="M21 12a8 8 0 0 1-11.7 7.1L4 20l1-4.8A8 8 0 1 1 21 12z"/>',
  copiar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v.01M14 20h.01M17 20h4v-3"/>',
  compartilhar: '<path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>',
  casa: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
  grade: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  mensagem: '<path d="M4 5h16v11H8l-4 4z"/>',
  bloqueio: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
  config: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  dinheiro: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  sair: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l-5-5 5-5M5 12h11"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  lapis: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
  lixeira: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  presente: '<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1s6 1 6 1 6 2 6-1-4-3-6 1"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  cadeado: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  maos: '<path d="M8 13V5a1.5 1.5 0 0 1 3 0v6M11 10V4a1.5 1.5 0 0 1 3 0v6M14 10V5a1.5 1.5 0 0 1 3 0v7M17 11a1.5 1.5 0 0 1 3 0v3a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-3l-2.5-4a1.5 1.5 0 0 1 2.5-1.6L8 13"/>',
  gota: '<path d="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z"/>',
  grafico: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>'
};

export function icone(nome, tamanho = 20) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', tamanho);
  svg.setAttribute('height', tamanho);
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.9');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = ICONES[nome] || ICONES.info; // conteúdo fixo, nunca dado de usuário
  return svg;
}

// ---------- Toast ----------
export function toast(mensagem, tipo = 'normal', duracaoMs = 3200) {
  let area = document.querySelector('.toast-area');
  if (!area) {
    area = h('div', { class: 'toast-area', role: 'status', 'aria-live': 'polite' });
    document.body.append(area);
  }
  const item = h('div', { class: `toast ${tipo === 'normal' ? '' : 'toast-' + tipo}` }, mensagem);
  area.append(item);
  setTimeout(() => item.remove(), duracaoMs);
}

// ---------- Modal ----------
/**
 * Abre uma janela por cima da tela.
 * acoes: [{ texto, classe, aoClicar }] — se aoClicar devolver false, o modal não fecha.
 * Devolve uma função para fechar.
 */
export function abrirModal({ titulo, conteudo, acoes = [], aoFechar }) {
  const anterior = document.activeElement;
  let fechado = false;
  const fechar = () => {
    if (fechado) return;
    fechado = true;
    fundo.remove();
    if (aoFechar) aoFechar();
    document.removeEventListener('keydown', aoTeclar);
    if (anterior && anterior.focus) anterior.focus();
  };
  // Esc fecha só a janela que está por cima
  const aoTeclar = (e) => {
    const todas = document.querySelectorAll('.modal-fundo');
    if (e.key === 'Escape' && todas[todas.length - 1] === fundo) fechar();
  };

  const idTitulo = 'modal-titulo-' + Math.random().toString(36).slice(2, 8);
  const caixa = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': idTitulo },
    h('div', { class: 'modal-topo' },
      h('h2', { id: idTitulo }, titulo),
      h('button', { class: 'btn btn-secundario btn-icone', type: 'button', 'aria-label': 'Fechar', onclick: fechar }, icone('x'))
    ),
    conteudo,
    acoes.length ? h('div', { class: 'modal-acoes' },
      acoes.map(a => h('button', {
        type: 'button',
        class: `btn ${a.classe || 'btn-secundario'}`,
        onclick: async () => {
          const resultado = a.aoClicar ? await a.aoClicar() : undefined;
          if (resultado !== false) fechar();
        }
      }, a.texto))
    ) : null
  );
  const fundo = h('div', { class: 'modal-fundo', onclick: (e) => { if (e.target === fundo) fechar(); } }, caixa);
  document.body.append(fundo);
  document.addEventListener('keydown', aoTeclar);
  const primeiroCampo = caixa.querySelector('input, select, textarea');
  (primeiroCampo || caixa.querySelector('button')).focus();
  return fechar;
}

/** Pergunta de confirmação. Devolve uma Promise com true/false. */
export function confirmar(titulo, mensagem, textoConfirmar = 'Confirmar', perigo = false) {
  return new Promise((resolver) => {
    let resposta = false;
    abrirModal({
      titulo,
      conteudo: h('p', { class: 'texto-suave' }, mensagem),
      acoes: [
        { texto: 'Cancelar', classe: 'btn-secundario', aoClicar: () => { resposta = false; } },
        { texto: textoConfirmar, classe: perigo ? 'btn-perigo' : 'btn-primario', aoClicar: () => { resposta = true; } }
      ],
      // Fechar pelo X, pelo Esc ou clicando fora conta como "não"
      aoFechar: () => resolver(resposta)
    });
  });
}

/** Mostra erro embaixo de um campo de formulário (e limpa ao digitar). */
export function mostrarErroCampo(campoWrapper, mensagem) {
  limparErroCampo(campoWrapper);
  campoWrapper.classList.add('com-erro');
  const msg = h('span', { class: 'erro-campo', role: 'alert' }, mensagem);
  campoWrapper.append(msg);
  const entrada = campoWrapper.querySelector('input, select, textarea');
  if (entrada) {
    entrada.setAttribute('aria-invalid', 'true');
    entrada.addEventListener('input', () => limparErroCampo(campoWrapper), { once: true });
  }
}

export function limparErroCampo(campoWrapper) {
  campoWrapper.classList.remove('com-erro');
  campoWrapper.querySelectorAll('.erro-campo').forEach(e => e.remove());
  const entrada = campoWrapper.querySelector('input, select, textarea');
  if (entrada) entrada.removeAttribute('aria-invalid');
}

/** Cria um campo de formulário completo (rótulo + entrada + dica) */
export function campo({ id, rotulo, tipo = 'text', valor = '', dica, atributos = {}, opcoes }) {
  let entrada;
  if (tipo === 'select') {
    entrada = h('select', { id, name: id, ...atributos },
      (opcoes || []).map(o => h('option', { value: o.valor, selected: String(o.valor) === String(valor) }, o.texto)));
  } else if (tipo === 'textarea') {
    entrada = h('textarea', { id, name: id, ...atributos });
    entrada.value = valor ?? '';
  } else {
    entrada = h('input', { id, name: id, type: tipo, ...atributos });
    entrada.value = valor ?? '';
  }
  return h('div', { class: 'campo' },
    h('label', { for: id }, rotulo),
    entrada,
    dica ? h('span', { class: 'dica' }, dica) : null
  );
}

/** Foto redonda de uma pessoa (ou as iniciais, se ainda não tiver foto) */
export function avatarPessoa(pessoa, tamanho = 44) {
  const nome = String(pessoa?.nome || '?').trim();
  const iniciais = nome.split(/\s+/).slice(0, 2).map(p => p[0]).join('').toUpperCase();
  const estilo = { width: tamanho + 'px', height: tamanho + 'px', fontSize: Math.round(tamanho * 0.36) + 'px' };
  // tema-* = cor escolhida pela profissional (fundo das iniciais)
  return h('span', { class: `avatar-pessoa${pessoa?.cor ? ' tema-' + pessoa.cor : ''}`, style: estilo },
    pessoa?.foto ? h('img', { src: pessoa.foto, alt: '' }) : iniciais);
}
