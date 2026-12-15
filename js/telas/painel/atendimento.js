// ==========================================================
// TELA: ATENDIMENTO — o "quanto falta pagar" na hora.
// ==========================================================
import * as api from '../../api/index.js';
import { h, preencher, icone, toast, confirmar } from '../../utils/dom.js';
import { moeda, isoDia, dataPorExtenso, hora, telefone, iniciais, dataCompleta } from '../../utils/formato.js';
import { METODOS_PAGAMENTO } from '../../regras/pagamento.js';
import { montarPainel, tratarErro, etiquetaStatus, avatar } from './layout.js';

const { conteudo, acoes, usuario } = await montarPainel({ pagina: 'agenda', titulo: 'Atendimento' });
const id = new URLSearchParams(location.search).get('id');
let metodo = 'pix';

carregar();

async function carregar() {
  if (!id) { preencher(conteudo, h('div', { class: 'vazio' }, 'Atendimento não informado.')); return; }
  try {
    const a = await api.obterAgendamento(id);
    desenhar(a);
  } catch (e) {
    tratarErro(e);
    preencher(conteudo, h('div', { class: 'vazio' }, h('strong', {}, 'Atendimento não encontrado'), h('a', { href: 'index.html' }, 'Voltar para a agenda')));
  }
}

function desenhar(a) {
  const c = a.cliente || { nome: '—', telefone: '' };
  preencher(acoes, h('a', { class: 'btn btn-secundario', href: `index.html?dia=${isoDia(a.inicio)}` }, icone('voltar'), 'Agenda'));

  const pago = a.total - a.faltaPagar;
  const aberto = ['confirmado', 'pendente'].includes(a.status);

  preencher(conteudo,
    h('div', { class: 'duas-colunas' },
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px' } },
        // Cliente
        h('div', { class: 'card', style: { display: 'flex', gap: '14px', alignItems: 'center' } },
          h('div', { class: 'icone-bloco tom-rosa', style: { width: '56px', height: '56px', borderRadius: '50%', fontWeight: '800', fontSize: '18px' } }, iniciais(c.nome)),
          h('div', { style: { flex: '1', minWidth: '0' } },
            h('h2', {}, c.nome),
            h('p', { class: 'texto-suave texto-pequeno' }, `${dataPorExtenso(a.inicio)} · ${hora(a.inicio)} às ${hora(a.fim)}`),
            h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginTop: '6px' } },
              a.profissional ? h('span', { class: 'chip chip-pessoa' }, avatar(a.profissional, 18), `Com ${a.profissional.nome}`) : null,
              a.origem === 'encaixe' ? h('span', { class: 'chip' }, 'Encaixe · sem sinal') : null)),
          etiquetaStatus(a.status)
        ),
        // Serviços
        h('div', { class: 'card' },
          h('h2', { style: { marginBottom: '8px' } }, 'Serviços'),
          a.servicos.map(s => h('div', { class: 'linha-info' }, h('span', {}, s.nome), h('span', {}, moeda(s.preco)))),
          h('hr', { class: 'divisor' }),
          h('div', { class: 'linha-info' }, h('span', {}, 'Total'), h('span', {}, moeda(a.total))),
          a.pagamentos.map(p => h('div', { class: 'linha-info' },
            h('span', {}, `${p.tipo === 'sinal' ? 'Sinal' : 'Pagamento'} (${METODOS_PAGAMENTO.find(m => m.valor === p.metodo)?.texto || p.metodo}, ${dataCompleta(p.em)})`),
            h('span', { style: { color: 'var(--status-confirmado-texto)' } }, '− ' + moeda(p.valor))))
        ),
        // Observações
        h('div', { class: 'aviso aviso-info' }, icone('info'),
          h('div', {}, h('strong', {}, 'Observações da cliente'),
            h('p', {}, c.observacoes || 'Nenhuma observação ainda.'),
            usuario.ehDona ? h('a', { href: `clientes.html?id=${encodeURIComponent(c.id || '')}`, class: 'texto-pequeno' }, 'Ver ficha da cliente') : null)),
        c.telefone ? h('a', { class: 'btn btn-secundario', href: `https://wa.me/55${c.telefone}`, target: '_blank', rel: 'noopener noreferrer' },
          icone('whatsapp'), `Chamar no WhatsApp · ${telefone(c.telefone)}`) : null
      ),
      // Pagamento
      h('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '14px' } },
        a.faltaPagar > 0
          ? h('div', { class: 'falta-pagar' }, h('span', { style: { fontWeight: '700' } }, 'Falta pagar'), h('strong', {}, moeda(a.faltaPagar)))
          : h('div', { class: 'falta-pagar' }, h('span', { style: { fontWeight: '700' } }, 'Tudo pago'), h('span', { class: 'chip status-confirmado' }, `✓ ${moeda(pago)}`)),
        a.status === 'pendente' ? h('div', { class: 'aviso aviso-atencao' }, icone('relogio'),
          h('span', {}, `A cliente ainda não pagou o sinal. O Pix expira às ${hora(a.pixExpiraEm)}.`)) : null,
        aberto && a.faltaPagar > 0 ? blocoReceber(a) : null,
        aberto && a.faltaPagar === 0 ? h('button', { type: 'button', class: 'btn btn-primario btn-grande', onclick: () => mudarStatus(a, 'concluido', 'Atendimento concluído.') }, 'Marcar como concluído') : null,
        aberto ? h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' } },
          h('button', { type: 'button', class: 'btn btn-perigo', onclick: async () => {
            if (await confirmar('Cliente faltou?', 'O agendamento fica marcado como falta e o sinal fica retido, conforme a política.', 'Marcar falta', true)) mudarStatus(a, 'faltou', 'Falta registrada.');
          } }, 'Cliente faltou'),
          h('button', { type: 'button', class: 'btn btn-secundario', onclick: async () => {
            if (await confirmar('Cancelar agendamento?', 'O horário volta a ficar livre para outras clientes.', 'Cancelar agendamento', true)) mudarStatus(a, 'cancelado', 'Agendamento cancelado.');
          } }, 'Cancelar')
        ) : null,
        !aberto && ['cancelado', 'faltou'].includes(a.status) ? h('button', { type: 'button', class: 'btn btn-fantasma', onclick: () => mudarStatus(a, 'confirmado', 'Agendamento reaberto.') }, 'Desfazer e voltar para confirmado') : null
      )
    )
  );
}

function blocoReceber(a) {
  const entradaValor = h('input', { type: 'number', step: '0.01', min: '0.01', max: String(a.faltaPagar), id: 'valor-recebido', class: 'entrada' });
  entradaValor.value = a.faltaPagar.toFixed(2);
  const botao = h('button', { type: 'button', class: 'btn btn-primario btn-grande btn-bloco' }, `Receber ${moeda(a.faltaPagar)} e concluir`);
  entradaValor.addEventListener('input', () => {
    const v = Number(entradaValor.value) || 0;
    botao.textContent = v >= a.faltaPagar ? `Receber ${moeda(v)} e concluir` : `Receber ${moeda(v)} (parcial)`;
  });
  const pilulas = h('div', { class: 'pilulas', role: 'group', 'aria-label': 'Forma de pagamento' },
    METODOS_PAGAMENTO.map(m => h('button', {
      type: 'button', class: 'pilula', 'aria-pressed': String(m.valor === metodo),
      onclick: (e) => { metodo = m.valor; pilulas.querySelectorAll('.pilula').forEach(b => b.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); }
    }, m.texto)));
  botao.addEventListener('click', async () => {
    botao.disabled = true;
    try {
      const atualizado = await api.registrarPagamento(a.id, { metodo, valor: Number(entradaValor.value) });
      toast(atualizado.status === 'concluido' ? 'Pagamento recebido. Atendimento concluído!' : 'Pagamento parcial registrado.', 'sucesso');
      desenhar(atualizado);
    } catch (e) { tratarErro(e); botao.disabled = false; }
  });
  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
    h('span', { class: 'rotulo' }, 'Como ela pagou o restante?'), pilulas,
    h('div', { class: 'campo' }, h('label', { for: 'valor-recebido' }, 'Valor recebido (R$)'), entradaValor),
    botao);
}

async function mudarStatus(a, status, mensagem) {
  try {
    const atualizado = await api.alterarStatus(a.id, status);
    toast(mensagem, 'sucesso');
    desenhar(atualizado);
  } catch (e) { tratarErro(e); }
}
