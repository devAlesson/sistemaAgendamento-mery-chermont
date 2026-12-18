// ==========================================================
// TELA: PROFISSIONAIS (só a dona)
// Cadastra quem atende, quais serviços cada uma faz, os horários
// (com intervalo) e o login de acesso à própria agenda.
// ==========================================================
import * as api from '../../api/index.js';
import { h, preencher, icone, toast, abrirModal, campo, mostrarErroCampo } from '../../utils/dom.js';
import { validarImagem, TIPOS_IMAGEM } from '../../utils/validacao.js';
import { reduzirImagem } from '../../utils/imagem.js';
import { montarPainel, tratarErro, avatar, editorHorarios } from './layout.js';
import { moeda } from '../../utils/formato.js';
import { CORES_PROFISSIONAL } from '../../regras/cores.js';

const { conteudo, acoes } = await montarPainel({ pagina: 'profissionais', titulo: 'Profissionais' });
acoes.append(h('button', { type: 'button', class: 'btn btn-primario', onclick: () => modalProfissional() }, icone('mais'), 'Nova profissional'));

const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const area = h('div', { class: 'grade-cards' });
conteudo.append(
  h('div', { class: 'aviso aviso-info' }, icone('info'),
    h('span', {}, 'Cada profissional tem a própria agenda e entra no painel com o próprio usuário. Ela vê e finaliza só os atendimentos dela. Só você tem acesso ao resto do sistema.')),
  area);

let servicos = [];
carregar();

async function carregar() {
  try {
    const [lista, servs] = await Promise.all([api.listarProfissionais({ incluirInativas: true }), api.listarServicos({ incluirInativos: true })]);
    servicos = servs;
    preencher(area, lista.map(cartao));
  } catch (e) { tratarErro(e); }
}

function cartao(p) {
  const dias = Object.entries(p.horarios).filter(([, x]) => x).map(([d]) => DIAS_CURTOS[d]).join(', ');
  return h('div', { class: `card cartao-equipe tema-${p.cor}`, style: { opacity: p.ativo ? '1' : '0.55' } },
    h('div', { style: { display: 'flex', gap: '12px', alignItems: 'center' } },
      avatar(p, 56),
      h('div', { style: { flex: '1', minWidth: '0' } },
        h('strong', {}, p.nome),
        h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '4px' } },
          h('span', { class: 'chip chip-tema' }, p.papel === 'dona' ? 'Dona · acesso total' : 'Só a própria agenda'),
          p.ativo ? null : h('span', { class: 'chip status-cancelado' }, 'Desativada')))),
    h('div', { class: 'linha-info' }, h('span', {}, 'Usuário'), h('span', {}, p.usuario)),
    h('div', { class: 'linha-info' }, h('span', {}, 'Atende'), h('span', {}, dias || '—')),
    h('div', {},
      h('span', { class: 'rotulo' }, 'Serviços'),
      h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' } },
        servicos.filter(s => p.servicoIds.includes(s.id)).map(s => h('span', { class: 'chip chip-tema' }, `${s.nome} · ${moeda(p.precos?.[s.id] ?? s.preco)}`)))),
    h('div', { style: { display: 'flex', gap: '8px', marginTop: 'auto' } },
      h('button', { type: 'button', class: 'btn btn-secundario', onclick: () => modalProfissional(p) }, icone('lapis'), 'Editar'),
      p.papel === 'dona' ? null : h('button', { type: 'button', class: 'btn btn-fantasma', onclick: async () => {
        try { const ativa = await api.alternarProfissional(p.id); toast(ativa ? 'Profissional reativada.' : 'Acesso desativado. Ela some da página da cliente.'); carregar(); } catch (e) { tratarErro(e); }
      } }, p.ativo ? 'Desativar' : 'Reativar'))
  );
}

function modalProfissional(p = null) {
  let foto; // undefined = não mexe
  let cor = p?.cor || 'rosa';
  let fotoAtual = p?.foto || null;
  const previa = h('div', { style: { display: 'flex', alignItems: 'center', gap: '14px' } });
  const desenharPrevia = (f) => preencher(previa, avatar({ nome: p?.nome || '?', foto: f, cor }, 72),
    h('span', { class: 'texto-suave texto-pequeno' }, 'Foto de perfil: aparece para a cliente escolher a profissional.'));
  desenharPrevia(p?.foto || null);
  const fFoto = h('div', { class: 'campo' },
    h('label', { for: 'pf-foto' }, 'Foto'),
    h('input', { type: 'file', id: 'pf-foto', accept: TIPOS_IMAGEM.join(','), onchange: async (e) => {
      const erro = validarImagem(e.target.files[0]);
      if (erro) return mostrarErroCampo(fFoto, erro);
      try { foto = await reduzirImagem(e.target.files[0], 400, 0.85); fotoAtual = foto; desenharPrevia(foto); } catch (err) { mostrarErroCampo(fFoto, err.message); }
    } }));

  const fNome = campo({ id: 'pf-nome', rotulo: 'Nome', valor: p?.nome || '', atributos: { maxlength: 80 } });
  const fUsuario = campo({ id: 'pf-usuario', rotulo: 'Usuário para entrar', valor: p?.usuario || '',
    atributos: { maxlength: 20, autocapitalize: 'none', spellcheck: 'false', placeholder: 'ex.: ana' } });
  const fSenha = campo({ id: 'pf-senha', rotulo: p ? 'Nova senha (deixe vazio para manter)' : 'Senha', tipo: 'password',
    atributos: { autocomplete: 'new-password', minlength: 6 }, dica: 'Mínimo de 6 caracteres. Combine a senha pessoalmente, nunca por print.' });

  const marcados = new Set(p?.servicoIds || []);
  const precos = { ...(p?.precos || {}) };
  // Cada serviço marcado ganha um campo de preço: vazio = usa o preço padrão do serviço
  const listaServicos = h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
    servicos.filter(s => s.ativo || marcados.has(s.id)).map(s => {
      const preco = h('input', { type: 'number', class: 'entrada', step: '0.01', min: '0', inputmode: 'decimal',
        placeholder: `${moeda(s.preco)} (padrão)`, 'aria-label': `Preço de ${s.nome} com essa profissional`, hidden: !marcados.has(s.id),
        oninput: (e) => { precos[s.id] = e.target.value; } });
      preco.value = precos[s.id] ?? '';
      return h('div', { class: 'linha-servico-preco' },
        h('label', { class: 'linha-check', for: 'pf-s-' + s.id },
          h('input', { type: 'checkbox', id: 'pf-s-' + s.id, checked: marcados.has(s.id),
            onchange: (e) => { e.target.checked ? marcados.add(s.id) : marcados.delete(s.id); preco.hidden = !e.target.checked; } }),
          h('span', {}, s.nome)),
        preco);
    }));

  const horarios = editorHorarios(p?.horarios || {});

  // Bolinhas de cor: o cartão dela (no painel e na página da cliente) fica nesse tom
  const seletorCor = h('div', { class: 'seletor-cor', role: 'radiogroup', 'aria-label': 'Cor do cartão' },
    CORES_PROFISSIONAL.map(c => h('button', {
      type: 'button', role: 'radio', class: `bolinha-cor tema-${c.valor}`, 'aria-checked': String(c.valor === cor),
      'aria-label': c.texto, title: c.texto,
      onclick: (e) => {
        cor = c.valor;
        seletorCor.querySelectorAll('.bolinha-cor').forEach(b => b.setAttribute('aria-checked', 'false'));
        e.currentTarget.setAttribute('aria-checked', 'true');
        desenharPrevia(fotoAtual);
      }
    }, icone('check', 16))));

  abrirModal({
    titulo: p ? `Editar ${p.nome}` : 'Nova profissional',
    conteudo: h('div', { style: { display: 'flex', flexDirection: 'column', gap: '14px' } },
      previa, fFoto,
      h('div', { class: 'campo' }, h('span', { class: 'rotulo' }, 'Cor do cartão'), seletorCor,
        h('span', { class: 'dica' }, 'Aparece no painel e para a cliente na hora de escolher com quem fazer.')),
      fNome, h('div', { class: 'grade-campos' }, fUsuario, fSenha),
      h('h3', {}, 'Serviços e preços dela'),
      h('p', { class: 'texto-suave texto-pequeno', style: { marginTop: '-8px' } }, 'Marque o que ela faz. Se o preço dela for diferente, digite ao lado; vazio usa o preço padrão do serviço.'),
      listaServicos,
      h('h3', {}, 'Dias e horários'),
      horarios.el),
    acoes: [
      { texto: 'Cancelar' },
      { texto: 'Salvar', classe: 'btn-primario', aoClicar: async () => {
        try {
          await api.salvarProfissional({
            id: p?.id, nome: fNome.querySelector('input').value, usuario: fUsuario.querySelector('input').value,
            senha: fSenha.querySelector('input').value, servicoIds: [...marcados], precos, cor, horarios: horarios.valor(), foto
          });
          toast('Profissional salva.', 'sucesso'); carregar();
        } catch (e) { tratarErro(e); return false; }
      } }
    ]
  });
}
