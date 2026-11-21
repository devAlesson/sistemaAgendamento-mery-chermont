// ==========================================================
// LAYOUT DO PAINEL — menu, topo e área de conteúdo.
// Toda página do painel chama montarPainel() primeiro.
//
// ATENÇÃO (segurança): esta checagem de login é só para a
// demonstração. Esconder a página no navegador não protege nada.
// No sistema real, é o SERVIDOR que se recusa a entregar os dados
// para quem não estiver logada.
// ==========================================================
import * as api from '../../api/index.js';
import { h, icone, toast } from '../../utils/dom.js';
import { mostrarFaixaDemo } from '../../utils/demo.js';

const MENU = [
  { id: 'agenda', texto: 'Agenda', href: 'index.html', icone: 'calendario' },
  { id: 'link', texto: 'Link de agendamento', href: 'link.html', icone: 'compartilhar' },
  { id: 'clientes', texto: 'Clientes', href: 'clientes.html', icone: 'pessoas' },
  { id: 'servicos', texto: 'Serviços', href: 'servicos.html', icone: 'estrela' },
  { id: 'portfolio', texto: 'Portfólio', href: 'portfolio.html', icone: 'foto' },
  { id: 'loja', texto: 'Loja', href: 'loja.html', icone: 'sacola' },
  { id: 'mensagens', texto: 'Mensagens', href: 'mensagens.html', icone: 'whatsapp' },
  { id: 'financeiro', texto: 'Financeiro', href: 'financeiro.html', icone: 'grafico' },
  { id: 'restricoes', texto: 'Restrições', href: 'restricoes.html', icone: 'bloqueio' },
  { id: 'configuracoes', texto: 'Configurações', href: 'configuracoes.html', icone: 'config' }
];

/**
 * Monta o painel e devolve onde cada página coloca seu conteúdo.
 * @returns {{ conteudo: HTMLElement, acoes: HTMLElement }}
 */
export function montarPainel({ pagina, titulo, subtitulo = '' }) {
  if (!api.estaLogada()) {
    location.replace('login.html');
    throw new Error('Sem login'); // interrompe o resto da página
  }
  mostrarFaixaDemo();
  document.title = `${titulo} · Painel Mery Chermont`;

  const menu = h('nav', { class: 'menu-lateral', 'aria-label': 'Menu do painel', id: 'menu-lateral' },
    h('div', { class: 'menu-marca' },
      h('img', { src: '../assets/img/logo.jpg', alt: '' }),
      h('div', {}, h('strong', {}, 'Mery Chermont'), h('small', {}, 'PAINEL'))),
    MENU.map(m => h('a', { class: 'menu-item', href: m.href, 'aria-current': m.id === pagina ? 'page' : null }, icone(m.icone), m.texto)),
    h('div', { class: 'menu-separador' }),
    h('a', { class: 'menu-item', href: '../index.html', target: '_blank', rel: 'noopener' }, icone('casa'), 'Ver página da cliente'),
    h('button', {
      class: 'menu-item sair', type: 'button',
      onclick: async () => { await api.sairPainel(); location.href = 'login.html'; }
    }, icone('sair'), 'Sair')
  );

  let sombra = null;
  const alternarMenu = (abrir) => {
    menu.classList.toggle('aberto', abrir);
    botaoMenu.setAttribute('aria-expanded', String(abrir));
    if (abrir) {
      sombra = h('div', { class: 'menu-sombra', onclick: () => alternarMenu(false) });
      document.body.append(sombra);
    } else if (sombra) { sombra.remove(); sombra = null; }
  };
  const botaoMenu = h('button', {
    type: 'button', class: 'btn btn-secundario btn-icone', 'aria-label': 'Abrir menu',
    'aria-controls': 'menu-lateral', 'aria-expanded': 'false', onclick: () => alternarMenu(!menu.classList.contains('aberto'))
  }, icone('menu'));

  const acoes = h('div', { class: 'acoes' });
  const conteudo = h('div', { class: 'painel-corpo', style: { display: 'flex', flexDirection: 'column', gap: '16px' } });

  document.body.append(
    h('div', { class: 'painel' },
      h('div', { class: 'topo-celular' }, botaoMenu, h('strong', {}, titulo)),
      menu,
      h('main', { class: 'painel-conteudo' },
        h('div', { class: 'painel-cabecalho' },
          h('div', {}, subtitulo ? h('p', {}, subtitulo) : null, h('h1', {}, titulo)),
          acoes),
        conteudo)
    )
  );
  return { conteudo, acoes };
}

/** Mostra o erro da API de um jeito amigável */
export function tratarErro(erro) {
  console.error(erro);
  if (erro?.codigo === 'sem_login') { location.replace('login.html'); return; }
  toast(erro?.message || 'Algo deu errado. Tente de novo.', 'erro', 4500);
}

/** Etiqueta de status com texto (nunca só a cor) */
export function etiquetaStatus(status) {
  const textos = {
    pendente: 'Aguardando sinal', confirmado: 'Confirmado', concluido: 'Concluído',
    cancelado: 'Cancelado', faltou: 'Faltou', expirado: 'Pix expirou'
  };
  return h('span', { class: `chip status-${status}` }, textos[status] || status);
}
