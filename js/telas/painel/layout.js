// ==========================================================
// LAYOUT DO PAINEL — menu, topo e área de conteúdo.
// Toda página do painel chama  await montarPainel(...)  primeiro.
//
// O menu muda conforme quem entrou:
//  - dona: acesso total
//  - profissional: só a própria agenda e os atendimentos dela
//
// ATENÇÃO (segurança): esconder itens do menu é só conforto visual.
// No sistema real, é o SERVIDOR que se recusa a entregar dados
// para quem não tem permissão (por isso a api também confere).
// ==========================================================
import * as api from '../../api/index.js';
import { h, icone, toast, abrirModal, preencher, mostrarErroCampo, avatarPessoa } from '../../utils/dom.js';
import { validarImagem, TIPOS_IMAGEM } from '../../utils/validacao.js';
import { reduzirImagem } from '../../utils/imagem.js';
import { mostrarFaixaDemo } from '../../utils/demo.js';

const MENU = [
  { id: 'agenda', texto: 'Agenda', href: 'index.html', icone: 'calendario', todas: true },
  { id: 'link', texto: 'Link de agendamento', href: 'link.html', icone: 'compartilhar' },
  { id: 'pendencias', texto: 'Pendências', href: 'pendencias.html', icone: 'dinheiro', contador: true },
  { id: 'clientes', texto: 'Clientes', href: 'clientes.html', icone: 'pessoas' },
  { id: 'profissionais', texto: 'Profissionais', href: 'profissionais.html', icone: 'pessoa' },
  { id: 'servicos', texto: 'Serviços', href: 'servicos.html', icone: 'estrela' },
  { id: 'portfolio', texto: 'Portfólio', href: 'portfolio.html', icone: 'foto' },
  { id: 'loja', texto: 'Loja', href: 'loja.html', icone: 'sacola' },
  { id: 'mensagens', texto: 'Mensagens', href: 'mensagens.html', icone: 'whatsapp' },
  { id: 'financeiro', texto: 'Financeiro', href: 'financeiro.html', icone: 'grafico' },
  { id: 'restricoes', texto: 'Restrições', href: 'restricoes.html', icone: 'bloqueio' },
  { id: 'configuracoes', texto: 'Configurações', href: 'configuracoes.html', icone: 'config' }
];

/** Páginas que a profissional (não dona) pode abrir */
const PAGINAS_PROFISSIONAL = ['agenda'];

/** Foto redonda (ou iniciais). Fica em utils/dom.js para a área da cliente usar também. */
export const avatar = avatarPessoa;

/**
 * Monta o painel e devolve onde cada página coloca seu conteúdo.
 * @returns {Promise<{ conteudo: HTMLElement, acoes: HTMLElement, usuario: object }>}
 */
export async function montarPainel({ pagina, titulo, subtitulo = '' }) {
  const usuario = api.estaLogada() ? await api.usuarioAtual() : null;
  if (!usuario) {
    location.replace('login.html');
    return new Promise(() => {}); // a página para aqui enquanto o navegador troca de tela
  }
  const ehDona = usuario.papel === 'dona';
  if (!ehDona && !PAGINAS_PROFISSIONAL.includes(pagina)) {
    location.replace('index.html');
    return new Promise(() => {});
  }
  mostrarFaixaDemo();
  document.title = `${titulo} · Painel Mery Chermont`;

  const fotoMenu = h('button', {
    type: 'button', class: 'menu-perfil', 'aria-label': 'Trocar minha foto', onclick: () => modalMinhaFoto(usuario, atualizarFotos)
  }, avatar(usuario, 48), h('div', {}, h('strong', {}, usuario.nome), h('small', {}, ehDona ? 'DONA · PAINEL' : 'PROFISSIONAL')));
  function atualizarFotos(novo) {
    Object.assign(usuario, novo);
    fotoMenu.replaceChild(avatar(usuario, 48), fotoMenu.firstChild);
  }

  const itens = MENU.filter(m => ehDona || m.todas);
  const menu = h('nav', { class: 'menu-lateral', 'aria-label': 'Menu do painel', id: 'menu-lateral' },
    h('button', { type: 'button', class: 'btn btn-secundario btn-icone menu-fechar', 'aria-label': 'Fechar menu', onclick: () => alternarMenu(false) }, icone('x')),
    fotoMenu,
    itens.map(m => {
      // Número vermelho ao lado de "Pendências" quando tem alguém devendo
      const qtd = m.contador ? api.contarPendencias() : 0;
      return h('a', { class: 'menu-item', href: m.href, 'aria-current': m.id === pagina ? 'page' : null }, icone(m.icone), m.texto,
        qtd ? h('span', { class: 'contador-menu', 'aria-label': `${qtd} em aberto` }, qtd) : null);
    }),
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
  // No celular e no tablet o menu fica escondido: abre no ☰ e fecha no X, no Esc ou tocando fora
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('aberto')) alternarMenu(false); });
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
  return { conteudo, acoes, usuario: { ...usuario, ehDona } };
}

/** Cada pessoa troca a própria foto de perfil */
function modalMinhaFoto(usuario, aoSalvar) {
  let nova;
  const previa = h('div', { style: { display: 'flex', justifyContent: 'center' } }, avatar(usuario, 120));
  const fArquivo = h('div', { class: 'campo' },
    h('label', { for: 'minha-foto' }, 'Escolher foto'),
    h('input', { type: 'file', id: 'minha-foto', accept: TIPOS_IMAGEM.join(','), onchange: async (e) => {
      const arquivo = e.target.files[0];
      const erro = validarImagem(arquivo);
      if (erro) return mostrarErroCampo(fArquivo, erro);
      try {
        nova = await reduzirImagem(arquivo, 400, 0.85); // foto de perfil não precisa ser grande
        preencher(previa, avatar({ ...usuario, foto: nova }, 120));
      } catch (err) { mostrarErroCampo(fArquivo, err.message); }
    } }),
    h('span', { class: 'dica' }, 'Essa foto aparece no seu menu e para as clientes escolherem a profissional.'));
  abrirModal({
    titulo: 'Minha foto',
    conteudo: h('div', { style: { display: 'flex', flexDirection: 'column', gap: '14px' } }, previa, fArquivo),
    acoes: [
      usuario.foto ? { texto: 'Remover foto', classe: 'btn-perigo', aoClicar: async () => {
        try { aoSalvar(await api.atualizarMinhaFoto(null)); toast('Foto removida.'); } catch (e) { tratarErro(e); return false; }
      } } : { texto: 'Cancelar' },
      { texto: 'Salvar foto', classe: 'btn-primario', aoClicar: async () => {
        if (!nova) { mostrarErroCampo(fArquivo, 'Escolha uma foto.'); return false; }
        try { aoSalvar(await api.atualizarMinhaFoto(nova)); toast('Foto atualizada.', 'sucesso'); } catch (e) { tratarErro(e); return false; }
      } }
    ]
  });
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

/** Editor de horários (dias, abre/fecha e intervalo) usado em Profissionais */
export function editorHorarios(horarios = {}) {
  const NOMES = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const linhas = NOMES.map((nome, d) => {
    const hh = horarios[d];
    const aberto = h('input', { type: 'checkbox', id: 'hd-' + d, checked: !!hh });
    const abre = h('input', { type: 'time', class: 'entrada', value: hh?.abre || '08:00', 'aria-label': `${nome}: abre` });
    const fecha = h('input', { type: 'time', class: 'entrada', value: hh?.fecha || '18:00', 'aria-label': `${nome}: fecha` });
    const intIni = h('input', { type: 'time', class: 'entrada', value: hh?.intervalo?.inicio || '', 'aria-label': `${nome}: início do intervalo` });
    const intFim = h('input', { type: 'time', class: 'entrada', value: hh?.intervalo?.fim || '', 'aria-label': `${nome}: fim do intervalo` });
    const campos = h('div', { class: 'linha-horario-campos', hidden: !hh },
      h('div', {}, h('small', {}, 'Atende'), h('div', { class: 'par-horas' }, abre, h('span', {}, 'às'), fecha)),
      h('div', {}, h('small', {}, 'Intervalo (opcional)'), h('div', { class: 'par-horas' }, intIni, h('span', {}, 'às'), intFim)));
    aberto.addEventListener('change', () => { campos.hidden = !aberto.checked; });
    return {
      el: h('div', { class: 'linha-horario' },
        h('label', { class: 'linha-check', for: 'hd-' + d, style: { alignItems: 'center' } }, aberto, h('strong', {}, nome)), campos),
      valor: () => aberto.checked ? { abre: abre.value, fecha: fecha.value, intervalo: (intIni.value || intFim.value) ? { inicio: intIni.value, fim: intFim.value } : null } : null
    };
  });
  return {
    el: h('div', { class: 'editor-horarios' }, linhas.map(l => l.el)),
    valor: () => Object.fromEntries(linhas.map((l, d) => [d, l.valor()]))
  };
}
