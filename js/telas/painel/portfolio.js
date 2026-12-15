// ==========================================================
// TELA: PORTFÓLIO — a Mery posta as fotos dos trabalhos.
// Segurança: só aceita JPG/PNG/WEBP de até 3 MB, e a foto é
// redimensionada antes de guardar.
// ==========================================================
import * as api from '../../api/index.js';
import { h, preencher, icone, toast, abrirModal, campo, confirmar, mostrarErroCampo } from '../../utils/dom.js';
import { validarImagem, TIPOS_IMAGEM } from '../../utils/validacao.js';
import { reduzirImagem } from '../../utils/imagem.js';
import { montarPainel, tratarErro } from './layout.js';

const { conteudo, acoes } = await montarPainel({ pagina: 'portfolio', titulo: 'Portfólio' });
acoes.append(h('button', { type: 'button', class: 'btn btn-primario', onclick: modalNovaFoto }, icone('mais'), 'Adicionar foto'));
const area = h('div', { class: 'grade-fotos' });
conteudo.append(
  h('p', { class: 'texto-suave' }, 'Essas fotos aparecem na aba "Fotos" da sua página. Ligue cada foto a um serviço para a cliente poder clicar em "Quero esse".'),
  area);
carregar();

async function carregar() {
  try {
    const lista = await api.listarPortfolio();
    preencher(area, lista.map(p => h('div', { style: { display: 'flex', flexDirection: 'column', gap: '6px' } },
      h('div', { class: `foto tom-${p.tom || 'rosa'}` },
        p.imagem ? h('img', { src: p.imagem, alt: p.titulo }) : icone('foto'),
        h('button', { type: 'button', class: 'botao-remover-foto', 'aria-label': `Remover ${p.titulo}`, onclick: async () => {
          if (!(await confirmar('Remover foto', `"${p.titulo}" sai da sua página.`, 'Remover', true))) return;
          try { await api.removerItemPortfolio(p.id); toast('Foto removida.'); carregar(); } catch (e) { tratarErro(e); }
        } }, icone('lixeira'))),
      h('strong', { class: 'texto-pequeno' }, p.titulo),
      h('span', { class: 'chip', style: { alignSelf: 'flex-start' } }, p.categoria)
    )));
  } catch (e) { tratarErro(e); }
}

async function modalNovaFoto() {
  let servicos;
  try { servicos = await api.listarServicos(); } catch (e) { return tratarErro(e); }
  let imagemReduzida = null;
  const previa = h('div', { class: 'foto tom-rosa', style: { aspectRatio: '4 / 3' } }, icone('foto'));
  const fArquivo = h('div', { class: 'campo' },
    h('label', { for: 'p-arquivo' }, 'Foto'),
    h('input', { type: 'file', id: 'p-arquivo', accept: TIPOS_IMAGEM.join(','), onchange: async (e) => {
      const arquivo = e.target.files[0];
      const erro = validarImagem(arquivo);
      if (erro) { imagemReduzida = null; return mostrarErroCampo(fArquivo, erro); }
      try {
        imagemReduzida = await reduzirImagem(arquivo);
        preencher(previa, h('img', { src: imagemReduzida, alt: 'Prévia' }));
      } catch (err) { mostrarErroCampo(fArquivo, err.message); }
    } }),
    h('span', { class: 'dica' }, 'JPG, PNG ou WEBP, até 3 MB.'));
  const fTitulo = campo({ id: 'p-titulo', rotulo: 'Título', atributos: { maxlength: 60, placeholder: 'Ex.: Francesinha rosé' } });
  const fCat = campo({ id: 'p-cat', rotulo: 'Categoria', atributos: { maxlength: 30, placeholder: 'Gel, Fibra, Nail art, Pés…' } });
  const fServ = campo({ id: 'p-serv', rotulo: 'Serviço usado', tipo: 'select',
    opcoes: [{ valor: '', texto: 'Nenhum' }, ...servicos.map(s => ({ valor: s.id, texto: s.nome }))] });
  abrirModal({
    titulo: 'Adicionar foto',
    conteudo: h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } }, previa, fArquivo, fTitulo, h('div', { class: 'grade-campos' }, fCat, fServ)),
    acoes: [
      { texto: 'Cancelar' },
      { texto: 'Publicar', classe: 'btn-primario', aoClicar: async () => {
        if (!imagemReduzida) { mostrarErroCampo(fArquivo, 'Escolha uma foto.'); return false; }
        try {
          await api.salvarItemPortfolio({
            titulo: fTitulo.querySelector('input').value, categoria: fCat.querySelector('input').value,
            servicoId: fServ.querySelector('select').value, imagem: imagemReduzida
          });
          toast('Foto publicada na sua página.', 'sucesso'); carregar();
        } catch (e) { tratarErro(e); return false; }
      } }
    ]
  });
}
