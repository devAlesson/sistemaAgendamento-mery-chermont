// ==========================================================
// TELA: LOGIN DO PAINEL (SIMULADO)
// Senha da demonstração: mery2026
// ==========================================================
import * as api from '../../api/index.js';
import { h, icone, campo, mostrarErroCampo } from '../../utils/dom.js';
import { mostrarFaixaDemo } from '../../utils/demo.js';

if (api.estaLogada()) location.replace('index.html');

mostrarFaixaDemo();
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
          await api.entrarPainel(campoSenha.querySelector('input').value);
          location.replace('index.html');
        } catch (err) {
          mostrarErroCampo(campoSenha, err.message);
        } finally { botao.disabled = false; }
      }
    },
      h('div', { class: 'logo' }, h('img', { src: '../assets/img/logo.jpg', alt: 'Mery Chermont' })),
      h('div', { style: { textAlign: 'center' } }, h('h1', {}, 'Painel da Mery'), h('p', { class: 'texto-suave' }, 'Entre para ver sua agenda.')),
      campoSenha,
      botao,
      h('div', { class: 'aviso aviso-atencao' }, icone('cadeado'),
        h('span', {}, 'Demonstração: a senha é ', h('strong', {}, api.SENHA_DEMONSTRACAO),
          '. No sistema real, o login é protegido pelo servidor.')),
      h('a', { href: '../index.html', style: { textAlign: 'center' } }, 'Ir para a página da cliente')
    )
  )
);
