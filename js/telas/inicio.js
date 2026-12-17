// ==========================================================
// TELA: PÁGINA DA MERY (o que a cliente vê ao abrir o link)
// Responsabilidade: só mostrar dados e reagir a cliques.
// Regras e dados ficam na api/ e em regras/.
// ==========================================================
import * as api from '../api/index.js';
import { h, preencher, icone, toast, abrirModal, avatarPessoa } from '../utils/dom.js';
import { moeda, duracao } from '../utils/formato.js';
import { duracaoServicos, calcularSinal, menorPreco, precoVaria } from '../regras/pagamento.js';
import { mostrarFaixaDemo } from '../utils/demo.js';
import { lerSelecao, salvarSelecao } from './selecao.js';
import { copiarTexto, urlAgendamento } from '../utils/compartilhar.js';

const app = document.getElementById('app');
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

const estado = {
  dados: null,
  aba: 'servicos',
  selecionados: new Set(lerSelecao()),
  filtroFotos: 'Todos',
  filtroLoja: 'Todos'
};

iniciar();

async function iniciar() {
  mostrarFaixaDemo();
  try {
    estado.dados = await api.obterPaginaPublica();
    // Remove da seleção serviços que não existem mais
    const ativos = new Set(estado.dados.servicos.map(s => s.id));
    estado.selecionados = new Set([...estado.selecionados].filter(id => ativos.has(id)));
    if (location.hash === '#local') estado.aba = 'local';
    desenhar();
  } catch (erro) {
    preencher(app, h('p', { class: 'carregando' }, 'Não foi possível carregar a página. Tente de novo.'));
    console.error(erro);
  }
}

function desenhar() {
  const { config } = estado.dados;
  preencher(app,
    desenharCapa(),
    desenharPerfil(config),
    desenharAvisoReserva(config),
    h('div', { class: 'secao', style: { paddingBottom: '0' } }, desenharAbas()),
    h('div', { id: 'conteudo-aba' }),
    desenharBarra()
  );
  desenharConteudoAba();
  atualizarBarra();
}

// ---------- Capa e perfil ----------
function desenharCapa() {
  return h('div', { class: 'capa' },
    h('img', { src: 'assets/img/logo.jpg', alt: 'Logo Mery Chermont Nails' }),
    h('button', { class: 'btn btn-icone', type: 'button', 'aria-label': 'Compartilhar página', onclick: compartilhar }, icone('compartilhar'))
  );
}

async function compartilhar() {
  const url = urlAgendamento();
  if (navigator.share) {
    try { await navigator.share({ title: 'Mery Chermont', url }); } catch { /* cancelou */ }
  } else {
    await copiarTexto(url);
    toast('Link copiado.');
  }
}

function desenharPerfil(config) {
  return h('section', { class: 'perfil' },
    h('div', { class: 'perfil-topo' },
      // Foto da dona (se ela cadastrou) ou a logo
      h('div', { class: 'avatar' }, h('img', { src: estado.dados.fotoDona || 'assets/img/logo-quadrado.jpg', alt: estado.dados.fotoDona ? `Foto de ${config.nomeNegocio}` : '' })),
      h('span', { class: 'chip status-confirmado', style: { marginBottom: '6px' } }, 'Agenda aberta')
    ),
    h('h1', {}, config.nomeNegocio),
    h('p', { class: 'profissao' }, config.profissao),
    h('div', { class: 'perfil-local' },
      h('span', { class: 'icone-bloco' }, icone('pino')),
      h('div', {},
        h('strong', { style: { fontSize: '13px' } }, `${config.endereco.bairro}, ${config.endereco.cidade}`),
        h('p', { class: 'texto-suave texto-pequeno' }, config.endereco.referencia)
      )
    ),
    h('div', { class: 'perfil-acoes' },
      h('button', { class: 'btn btn-primario', type: 'button', onclick: () => trocarAba('local', true) }, icone('rota'), 'Como chegar'),
      h('a', { class: 'btn btn-secundario', href: `https://instagram.com/${encodeURIComponent(config.instagram)}`, target: '_blank', rel: 'noopener noreferrer' },
        icone('instagram'), '@' + config.instagram)
    )
  );
}

// ---------- Aviso da reserva (em destaque, logo na entrada) ----------
function desenharAvisoReserva(config) {
  return h('section', { class: 'aviso-reserva', 'aria-label': 'Como funciona a reserva' },
    h('div', { class: 'aviso-reserva-topo' },
      h('span', { class: 'aviso-reserva-icone' }, icone('escudo')),
      h('div', {},
        h('strong', {}, 'Como funciona a reserva'),
        h('p', {}, `Para garantir o seu horário, você paga ${config.sinalPercentual}% de sinal pelo Pix. A confirmação chega na hora, no seu WhatsApp.`))),
    h('div', { class: 'aviso-reserva-itens' },
      h('span', {}, icone('dinheiro'), `Sinal de ${config.sinalPercentual}%`),
      h('span', {}, icone('relogio'), `Tolerância de ${config.toleranciaMinutos} min`),
      h('span', {}, icone('calendario'), `Cancelar até ${config.cancelamentoHoras}h antes`))
  );
}

// ---------- Abas ----------
const ABAS = [
  { id: 'servicos', texto: 'Serviços' },
  { id: 'fotos', texto: 'Fotos' },
  { id: 'loja', texto: 'Loja' },
  { id: 'local', texto: 'Local' }
];

function desenharAbas() {
  return h('div', { class: 'abas', role: 'tablist', 'aria-label': 'Seções da página' },
    ABAS.map(a => h('button', {
      type: 'button', role: 'tab', id: 'aba-' + a.id,
      'aria-selected': String(estado.aba === a.id),
      'aria-controls': 'conteudo-aba',
      onclick: () => trocarAba(a.id)
    }, a.texto))
  );
}

function trocarAba(id, rolar = false) {
  estado.aba = id;
  document.querySelectorAll('.abas [role="tab"]').forEach(b => b.setAttribute('aria-selected', String(b.id === 'aba-' + id)));
  desenharConteudoAba();
  if (rolar) document.querySelector('.abas').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function desenharConteudoAba() {
  const area = document.getElementById('conteudo-aba');
  area.setAttribute('role', 'tabpanel');
  area.setAttribute('aria-labelledby', 'aba-' + estado.aba);
  const desenhos = { servicos: abaServicos, fotos: abaFotos, loja: abaLoja, local: abaLocal };
  preencher(area, desenhos[estado.aba]());
}

// ---------- Aba: Serviços ----------
function abaServicos() {
  const { config, servicos } = estado.dados;
  return h('div', { class: 'secao' },
    h('div', { class: 'secao-titulo' },
      h('h2', {}, 'Serviços'),
      h('span', { class: 'texto-suave texto-pequeno' }, 'Escolha um ou mais')
    ),
    servicos.length
      ? h('div', { class: 'lista-servicos' }, servicos.map(cardServico))
      : h('div', { class: 'vazio' }, h('strong', {}, 'Nenhum serviço disponível'), 'Volte mais tarde.')
  );
}

function cardServico(s) {
  const selecionado = estado.selecionados.has(s.id);
  const idDetalhes = 'det-' + s.id;
  const card = h('article', { class: 'servico', 'data-selecionado': String(selecionado) });
  const marcador = h('button', {
    type: 'button', class: 'marcador', 'aria-pressed': String(selecionado),
    'aria-label': `Selecionar ${s.nome}`,
    onclick: () => {
      if (estado.selecionados.has(s.id)) estado.selecionados.delete(s.id);
      else estado.selecionados.add(s.id);
      const agora = estado.selecionados.has(s.id);
      marcador.setAttribute('aria-pressed', String(agora));
      card.dataset.selecionado = String(agora);
      salvarSelecao([...estado.selecionados]);
      atualizarBarra();
    }
  }, icone('check'));

  const detalhes = h('div', { class: 'servico-detalhes', id: idDetalhes, hidden: true },
    s.descricao ? h('p', {}, s.descricao) : null,
    (s.inclui || []).map(item => h('div', { class: 'item-incluso' }, h('span', {}, icone('check')), h('span', {}, item)))
  );
  const botaoDetalhes = h('button', {
    type: 'button', class: 'ver-detalhes', 'aria-expanded': 'false', 'aria-controls': idDetalhes,
    onclick: () => {
      const abrir = detalhes.hidden;
      detalhes.hidden = !abrir;
      botaoDetalhes.setAttribute('aria-expanded', String(abrir));
      botaoDetalhes.textContent = abrir ? 'Fechar detalhes' : 'Ver detalhes';
    }
  }, 'Ver detalhes');

  card.append(
    h('div', { class: 'servico-linha' },
      s.foto
        ? h('span', { class: 'miniatura-servico' }, h('img', { src: s.foto, alt: '' }))
        : h('span', { class: `icone-bloco tom-${s.tom || 'rosa'}` }, icone(s.icone || 'estrela')),
      h('div', { class: 'servico-info' },
        h('span', { class: 'servico-nome' }, s.nome),
        h('div', { class: 'servico-chips' },
          h('span', { class: 'chip' }, duracao(s.duracaoMinutos)),
          h('span', { class: 'chip chip-preco' }, textoPreco(s))
        ),
        quemFaz(s)
      ),
      marcador
    ),
    detalhes,
    botaoDetalhes
  );
  return card;
}

/** Preço que a cliente vê: se muda conforme a profissional, mostra "a partir de" */
function textoPreco(s) {
  const profs = estado.dados.profissionais;
  return precoVaria(s, profs) ? `a partir de ${moeda(menorPreco(s, profs))}` : moeda(s.preco);
}

/** Fotinhas de quem faz o serviço (só se o studio tiver mais de uma profissional) */
function quemFaz(s) {
  const todas = estado.dados.profissionais;
  if (todas.length < 2) return null;
  const fazem = todas.filter(p => p.servicoIds.includes(s.id));
  return h('div', { class: 'quem-faz' },
    h('span', { class: 'quem-faz-fotos' }, fazem.map(p => avatarPessoa(p, 22))),
    h('span', {}, fazem.map(p => p.nome.split(' ')[0]).join(' ou ')));
}

// ---------- Barra fixa ----------
function desenharBarra() {
  return h('div', { class: 'barra-fixa' },
    h('div', { class: 'barra-fixa-conteudo' },
      h('div', { class: 'barra-resumo', 'aria-live': 'polite' },
        h('small', { id: 'barra-topo' }), h('strong', { id: 'barra-valor' })),
      h('a', { class: 'btn btn-primario btn-grande', id: 'barra-botao', href: 'agendar.html' }, 'Escolher horário')
    )
  );
}

function atualizarBarra() {
  const { config, servicos } = estado.dados;
  const escolhidos = servicos.filter(s => estado.selecionados.has(s.id));
  const topo = document.getElementById('barra-topo');
  const valor = document.getElementById('barra-valor');
  const botao = document.getElementById('barra-botao');
  if (!escolhidos.length) {
    topo.textContent = 'Nenhum serviço escolhido';
    valor.textContent = 'Escolha um serviço';
    botao.setAttribute('aria-disabled', 'true');
    botao.onclick = (e) => { e.preventDefault(); trocarAba('servicos'); toast('Escolha pelo menos um serviço.'); };
    return;
  }
  // Preço final só depois de escolher a profissional; aqui mostramos o menor possível
  const profs = estado.dados.profissionais;
  const total = escolhidos.reduce((t, s) => t + menorPreco(s, profs), 0);
  const varia = escolhidos.some(s => precoVaria(s, profs));
  topo.textContent = `${escolhidos.length} ${escolhidos.length === 1 ? 'serviço' : 'serviços'} · ${duracao(duracaoServicos(escolhidos))} · sinal ${moeda(calcularSinal(total, config.sinalPercentual))}`;
  valor.textContent = varia ? `a partir de ${moeda(total)}` : moeda(total);
  botao.removeAttribute('aria-disabled');
  botao.onclick = null;
}

// ---------- Aba: Fotos ----------
function abaFotos() {
  const { portfolio } = estado.dados;
  const categorias = ['Todos', ...new Set(portfolio.map(p => p.categoria))];
  const lista = estado.filtroFotos === 'Todos' ? portfolio : portfolio.filter(p => p.categoria === estado.filtroFotos);
  return h('div', { class: 'secao' },
    h('div', { class: 'secao-titulo' }, h('h2', {}, 'Trabalhos'), h('span', { class: 'texto-suave texto-pequeno' }, `${lista.length} fotos`)),
    h('div', { class: 'pilulas', role: 'group', 'aria-label': 'Filtrar fotos' },
      categorias.map(c => h('button', {
        type: 'button', class: 'pilula', 'aria-pressed': String(estado.filtroFotos === c),
        onclick: () => { estado.filtroFotos = c; desenharConteudoAba(); }
      }, c))
    ),
    lista.length
      ? h('div', { class: 'galeria' }, lista.map(p => h('button', {
        type: 'button', class: `foto tom-${p.tom || 'rosa'}`, style: { border: 'none', padding: '0', cursor: 'pointer' },
        'aria-label': `Ver ${p.titulo}`, onclick: () => abrirFoto(p)
      }, p.imagem ? h('img', { src: p.imagem, alt: '' }) : icone('foto'))))
      : h('div', { class: 'vazio' }, 'Nenhuma foto nessa categoria ainda.')
  );
}

function abrirFoto(p) {
  const servico = estado.dados.servicos.find(s => s.id === p.servicoId);
  abrirModal({
    titulo: p.titulo,
    conteudo: h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
      h('div', { class: `foto tom-${p.tom || 'rosa'}`, style: { aspectRatio: '4 / 5' } },
        p.imagem ? h('img', { src: p.imagem, alt: p.titulo }) : h('span', { class: 'texto-pequeno' }, 'foto do trabalho')),
      h('div', { class: 'servico-chips' },
        h('span', { class: 'chip' }, p.categoria),
        servico ? h('span', { class: 'chip chip-preco' }, `a partir de ${moeda(menorPreco(servico, estado.dados.profissionais))}`) : null),
      servico ? h('p', { class: 'texto-suave texto-pequeno' }, `Feito com: ${servico.nome}`) : null
    ),
    acoes: servico ? [{
      texto: 'Quero esse', classe: 'btn-primario btn-grande',
      aoClicar: () => {
        estado.selecionados.add(servico.id);
        salvarSelecao([...estado.selecionados]);
        trocarAba('servicos');
        atualizarBarra();
        toast('Serviço adicionado. Agora escolha o horário.', 'sucesso');
      }
    }] : []
  });
}

// ---------- Aba: Loja ----------
// A cliente só VÊ os produtos. Quem registra a venda é a Mery, no painel.
function abaLoja() {
  const { produtos } = estado.dados;
  const categorias = ['Todos', ...new Set(produtos.map(p => p.categoria || 'Outros'))];
  if (!categorias.includes(estado.filtroLoja)) estado.filtroLoja = 'Todos';
  const lista = estado.filtroLoja === 'Todos' ? produtos : produtos.filter(p => (p.categoria || 'Outros') === estado.filtroLoja);
  return h('div', { class: 'secao' },
    h('div', { class: 'secao-titulo' }, h('h2', {}, 'Loja do studio'), h('span', { class: 'texto-suave texto-pequeno' }, `${lista.length} produtos`)),
    h('div', { class: 'aviso aviso-info' }, icone('sacola'),
      h('span', {}, 'Os produtos são vendidos no studio. Peça para separar no dia do seu atendimento.')),
    categorias.length > 2 ? h('div', { class: 'pilulas', role: 'group', 'aria-label': 'Filtrar produtos' },
      categorias.map(c => h('button', {
        type: 'button', class: 'pilula', 'aria-pressed': String(estado.filtroLoja === c),
        onclick: () => { estado.filtroLoja = c; desenharConteudoAba(); }
      }, c))) : null,
    lista.length ? h('div', { class: 'vitrine' }, lista.map((p, i) => h('div', { class: 'card produto-vitrine' },
      h('div', { class: `produto-foto tom-${['rosa', 'lilas', 'pessego', 'menta'][i % 4]}` },
        p.foto ? h('img', { src: p.foto, alt: p.nome, loading: 'lazy' }) : icone('sacola', 30),
        p.estoque > 0 ? null : h('span', { class: 'chip status-pendente produto-esgotado' }, 'Esgotado')),
      h('div', { class: 'produto-info' },
        h('small', { class: 'texto-suave' }, p.categoria || 'Outros'),
        h('strong', {}, p.nome),
        p.descricao ? h('p', { class: 'texto-suave texto-pequeno' }, p.descricao) : null,
        h('strong', { class: 'produto-preco' }, moeda(p.preco))))))
      : h('div', { class: 'vazio' }, 'Nenhum produto nessa categoria.')
  );
}

// ---------- Aba: Local ----------
function abaLocal() {
  const { config } = estado.dados;
  const e = config.endereco;
  const enderecoTexto = `${e.rua}, ${e.bairro} — ${e.cidade}`;
  // Horário do studio = horário da dona (cada profissional tem o seu na hora de agendar)
  const horarios = Object.entries(config.horariosDona || {}).map(([dia, hh]) =>
    h('div', { class: 'linha-info' }, h('span', {}, DIAS[dia]),
      h('span', {}, hh ? `${hh.abre} às ${hh.fecha}${hh.intervalo ? ` · pausa ${hh.intervalo.inicio}–${hh.intervalo.fim}` : ''}` : 'Fechado')));
  // domingo por último fica mais natural
  horarios.push(horarios.shift());

  return h('div', { class: 'secao local-colunas' },
    h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
    h('h2', {}, 'Onde fica o studio'),
    h('div', { class: 'card', style: { padding: '0', overflow: 'hidden' } },
      h('div', { class: 'mapa', role: 'img', 'aria-label': 'Ilustração de mapa' }, h('span', { class: 'mapa-pino' })),
      h('div', { style: { padding: '14px 16px' } },
        h('strong', {}, `${e.rua}, ${e.bairro}`),
        h('p', { class: 'texto-suave texto-pequeno' }, e.cidade)
      )
    ),
    h('div', { class: 'aviso aviso-atencao' }, icone('info'),
      h('div', {}, h('strong', {}, 'Ponto de referência'), h('p', {}, e.referencia))),
    h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' } },
      h('div', { class: 'foto tom-rosa', style: { aspectRatio: '4 / 3', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: '700' } }, icone('foto'), 'Foto da fachada'),
      h('div', { class: 'foto tom-lilas', style: { aspectRatio: '4 / 3', flexDirection: 'column', gap: '4px', fontSize: '12px', fontWeight: '700' } }, icone('foto'), 'Foto da rua')
    ),
    h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' } },
      h('a', { class: 'btn btn-escuro', href: e.mapsUrl, target: '_blank', rel: 'noopener noreferrer' }, icone('pino'), 'Google Maps'),
      h('a', { class: 'btn btn-secundario', href: `https://waze.com/ul?q=${encodeURIComponent(enderecoTexto)}`, target: '_blank', rel: 'noopener noreferrer' }, icone('rota'), 'Waze')
    ),
    h('button', {
      type: 'button', class: 'btn btn-secundario btn-bloco', style: { borderStyle: 'dashed', color: 'var(--cor-primaria)' },
      onclick: async () => {
        await copiarTexto(`${enderecoTexto}. Referência: ${e.referencia}`);
        toast('Endereço copiado.', 'sucesso');
      }
    }, icone('copiar'), 'Copiar endereço para mandar a alguém')),
    h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
    h('h2', {}, 'Informações'),
    h('div', { class: 'card' },
      h('div', { class: 'linha-info' }, h('span', {}, 'Sinal'), h('span', {}, `${config.sinalPercentual}% via Pix`)),
      h('div', { class: 'linha-info' }, h('span', {}, 'Tolerância'), h('span', {}, `${config.toleranciaMinutos} minutos`)),
      h('div', { class: 'linha-info' }, h('span', {}, 'Cancelamento'), h('span', {}, `até ${config.cancelamentoHoras}h antes`)),
      h('hr', { class: 'divisor' }),
      horarios
    ))
  );
}
