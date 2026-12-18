// ==========================================================
// TELA: LINK DE AGENDAMENTO — para a Mery divulgar para as clientes.
// ==========================================================
import * as api from '../../api/index.js';
import { h, icone, toast } from '../../utils/dom.js';
import { urlAgendamento, copiarTexto, linkWhatsApp, compartilharNativo } from '../../utils/compartilhar.js';
import { preencherModelo } from '../../regras/mensagens.js';
import { montarPainel, tratarErro } from './layout.js';

const { conteudo } = await montarPainel({ pagina: 'link', titulo: 'Link de agendamento', subtitulo: 'Divulgue para as clientes' });
const url = urlAgendamento();

const MENSAGEM_PADRAO = 'Oi! Agora você pode agendar seu horário comigo direto pelo link:\n{link}\n\nÉ só escolher o serviço, o dia e o horário, e pagar o sinal pelo Pix. A confirmação chega no seu WhatsApp. Te espero! ✨';

iniciar();

async function iniciar() {
  let config;
  try { config = await api.obterConfig(); } catch (e) { return tratarErro(e); }

  // ---------- O link ----------
  const botaoCopiar = h('button', { type: 'button', class: 'btn btn-primario btn-grande', onclick: async () => {
    await copiarTexto(url);
    botaoCopiar.replaceChildren(icone('check'), 'Link copiado!');
    toast('Link copiado. Agora é só colar na conversa.', 'sucesso');
    setTimeout(() => botaoCopiar.replaceChildren(icone('copiar'), 'Copiar link'), 2500);
  } }, icone('copiar'), 'Copiar link');

  const cartaoLink = h('section', { class: 'card cartao-link' },
    h('div', { class: 'cartao-link-topo' },
      h('span', { class: 'icone-bloco', style: { background: 'var(--cor-botao)', color: 'var(--cor-botao-texto)' } }, icone('compartilhar')),
      h('div', {}, h('h2', {}, 'Seu link'), h('p', { class: 'texto-suave texto-pequeno' }, 'Qualquer cliente que abrir esse link consegue agendar sozinha.'))),
    h('div', { class: 'caixa-url' }, h('span', {}, url)),
    h('div', { class: 'botoes-link' },
      botaoCopiar,
      h('a', { class: 'btn btn-escuro btn-grande', href: linkWhatsApp(url), target: '_blank', rel: 'noopener noreferrer' }, icone('whatsapp'), 'Enviar no WhatsApp'),
      navigator.share ? h('button', { type: 'button', class: 'btn btn-secundario btn-grande',
        onclick: () => compartilharNativo({ titulo: 'Agende com Mery Chermont', url }) }, icone('compartilhar'), 'Compartilhar') : null,
      h('a', { class: 'btn btn-secundario btn-grande', href: url, target: '_blank', rel: 'noopener' }, icone('casa'), 'Ver como a cliente vê'))
  );

  // ---------- Mensagem pronta ----------
  const area = h('textarea', { id: 'msg-divulgacao', maxlength: 600, rows: 6, style: { minHeight: '150px' } });
  area.value = config.mensagemDivulgacao || MENSAGEM_PADRAO;
  const textoFinal = () => preencherModelo(area.value, { link: url });
  const previa = h('div', { class: 'previa-mensagem', 'aria-live': 'polite' });
  const atualizar = () => { previa.textContent = textoFinal(); enviarMsg.href = linkWhatsApp(textoFinal()); };
  const enviarMsg = h('a', { class: 'btn btn-escuro', target: '_blank', rel: 'noopener noreferrer' }, icone('whatsapp'), 'Enviar mensagem no WhatsApp');
  area.addEventListener('input', atualizar);

  const cartaoMensagem = h('section', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
    h('h2', {}, 'Mensagem pronta'),
    h('p', { class: 'texto-suave texto-pequeno' }, 'Edite do seu jeito. Onde estiver {link}, o sistema coloca o seu link.'),
    h('div', { class: 'campo' }, h('label', { for: 'msg-divulgacao', class: 'oculto-visualmente' }, 'Texto da mensagem'), area),
    h('span', { class: 'rotulo' }, 'Como a cliente vai receber:'),
    previa,
    h('div', { class: 'botoes-link' },
      h('button', { type: 'button', class: 'btn btn-primario', onclick: async () => {
        await copiarTexto(textoFinal()); toast('Mensagem copiada.', 'sucesso');
      } }, icone('copiar'), 'Copiar mensagem'),
      enviarMsg,
      h('button', { type: 'button', class: 'btn btn-fantasma', onclick: async () => {
        if (!area.value.includes('{link}')) { toast('Coloque {link} no texto para o link aparecer.', 'erro'); return; }
        try { await api.salvarConfig({ mensagemDivulgacao: area.value.trim() }); toast('Mensagem salva.', 'sucesso'); } catch (e) { tratarErro(e); }
      } }, 'Salvar texto'))
  );
  atualizar();

  // ---------- Dicas ----------
  const dica = (ic, titulo, texto) => h('div', { class: 'card dica-link' },
    h('span', { class: 'icone-bloco tom-rosa' }, icone(ic)),
    h('div', {}, h('strong', {}, titulo), h('p', { class: 'texto-suave texto-pequeno' }, texto)));

  conteudo.append(
    h('div', { class: 'duas-colunas' },
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px' } }, cartaoLink, cartaoMensagem),
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
        h('h2', {}, 'Onde colocar o link'),
        dica('instagram', 'Bio do Instagram', 'Cole o link no campo "Site" do perfil. Quem achar você no Instagram já agenda.'),
        dica('whatsapp', 'Mensagem automática do WhatsApp Business', 'Em Ferramentas comerciais > Mensagem de saudação, cole a mensagem pronta. Toda cliente nova já recebe o link.'),
        dica('mensagem', 'Status e destaques', 'Poste o link no status de vez em quando e deixe um destaque "Agende aqui" no Instagram.'),
        dica('pessoas', 'Clientes antigas', 'Mande a mensagem pronta para a sua lista de transmissão avisando da novidade.'),
        h('div', { class: 'aviso aviso-atencao' }, icone('info'),
          h('span', {}, 'Este é o link da demonstração. Divulgue para as clientes só quando o sistema final estiver no ar.'))
      )
    )
  );
}
