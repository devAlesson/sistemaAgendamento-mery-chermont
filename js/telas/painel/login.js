// ==========================================================
// TELA: LOGIN DO PAINEL (SIMULADO)
// Cada pessoa entra com o próprio usuário e senha.
// Demonstração:  mery / mery2026  (dona)   ·   ana / ana2026  (profissional)
// ==========================================================
import * as api from '../../api/index.js';
import { h, icone, campo, mostrarErroCampo } from '../../utils/dom.js';
import { mostrarFaixaDemo } from '../../utils/demo.js';

if (api.estaLogada()) location.replace('index.html');

mostrarFaixaDemo();
const campoUsuario = campo({ id: 'usuario', rotulo: 'Usuário', atributos: { autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false' } });
const campoSenha = campo({ id: 'senha', rotulo: 'Senha', tipo: 'password', atributos: { autocomplete: 'current-password' } });
const botao = h('button', { type: 'submit', class: 'btn btn-primario btn-grande btn-bloco' }, 'Entrar');

document.body.append(
  h('main', { class: 'tela-login' },
    h('form', {
      class: 'card caixa-login', novalidate: true,
      onsubmit: async (e) => {
        e.preventDefault();
        botao.disabled = true;
        try {
          await api.entrarPainel(campoUsuario.querySelector('input').value, campoSenha.querySelector('input').value);
          location.replace('index.html');
        } catch (err) {
          mostrarErroCampo(campoSenha, err.message);
        } finally { botao.disabled = false; }
      }
    },
      h('div', { class: 'logo' }, h('img', { src: '../assets/img/logo-quadrado.jpg', alt: 'Mery Chermont' })),
      h('div', { style: { textAlign: 'center' } }, h('h1', {}, 'Painel do studio'), h('p', { class: 'texto-suave' }, 'Entre com o seu usuário.')),
      campoUsuario,
      campoSenha,
      botao,
      h('div', { class: 'aviso aviso-atencao' }, icone('cadeado'),
        h('div', {},
          h('strong', {}, 'Demonstração'),
          api.LOGINS_DEMONSTRACAO.map(l => h('p', {}, `${l.usuario} / ${l.senha} — ${l.quem}`)),
          h('p', { class: 'texto-pequeno' }, 'No sistema real, o login é protegido pelo servidor.'))),
      h('a', { href: '../index.html', style: { textAlign: 'center', color: 'var(--cor-texto)' } }, 'Ir para a página da cliente')
    )
  )
);
