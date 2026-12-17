// ==========================================================
// TELA: ATENDIMENTO — o "quanto falta pagar" na hora.
// Aqui a profissional também lança ADICIONAIS (unha quebrada,
// reparo...), fecha o atendimento e, se faltar dinheiro, deixa
// PENDENTE. A dona ainda pode vender produtos da loja junto.
// ==========================================================
import * as api from '../../api/index.js';
import { h, preencher, icone, toast, confirmar, abrirModal, campo } from '../../utils/dom.js';
import { moeda, isoDia, dataPorExtenso, hora, telefone, iniciais, dataCompleta } from '../../utils/formato.js';
import { METODOS_PAGAMENTO } from '../../regras/pagamento.js';
import { montarPainel, tratarErro, etiquetaStatus, avatar } from './layout.js';
import { abrirVenda } from './venda.js';

const { conteudo, acoes, usuario } = await montarPainel({ pagina: 'agenda', titulo: 'Atendimento' });
const id = new URLSearchParams(location.search).get('id');
let metodo = 'pix';

carregar();

async function carregar() {
  if (!id) { preencher(conteudo, h('div', { class: 'vazio' }, 'Atendimento não informado.')); return; }
  try {
    const a = await api.obterAgendamento(id);
    const vendas = usuario.ehDona ? await api.listarVendas({ agendamentoId: a.id }) : [];
    desenhar(a, vendas.filter(v => v.status === 'ativa'));
  } catch (e) {
    tratarErro(e);
    preencher(conteudo, h('div', { class: 'vazio' }, h('strong', {}, 'Atendimento não encontrado'), h('a', { href: 'index.html' }, 'Voltar para a agenda')));
  }
}

const nomeMetodo = (m) => METODOS_PAGAMENTO.find(x => x.valor === m)?.texto || m;

function desenhar(a, vendas = []) {
  const c = a.cliente || { nome: '—', telefone: '' };
  preencher(acoes, h('a', { class: 'btn btn-secundario', href: `index.html?dia=${isoDia(a.inicio)}` }, icone('voltar'), 'Agenda'));

  const aberto = ['confirmado', 'pendente'].includes(a.status);
  const comPendencia = a.status === 'concluido' && a.faltaPagar > 0;
  const podeLancar = aberto || a.status === 'concluido';

  preencher(conteudo,
    // Aviso de dívida antiga da cliente (em vermelho)
    a.outrasPendencias > 0 ? h('div', { class: 'aviso aviso-atencao' }, icone('info'),
      h('div', {}, h('strong', {}, `${c.nome} tem ${moeda(a.outrasPendencias)} pendente de outra vez.`),
        usuario.ehDona ? h('a', { href: 'pendencias.html' }, 'Ver pendências') : h('p', {}, 'Avise a Mery.'))) : null,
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
        // Serviços, adicionais e pagamentos
        h('div', { class: 'card' },
          h('div', { class: 'card-titulo' }, h('h2', {}, 'Serviços'),
            podeLancar ? h('button', { type: 'button', class: 'btn btn-fantasma', onclick: () => modalAdicional(a) }, icone('mais'), 'Adicional') : null),
          a.servicos.map(s => h('div', { class: 'linha-info' }, h('span', {}, s.nome), h('span', {}, moeda(s.preco)))),
          a.adicionais.map(ad => h('div', { class: 'linha-info linha-adicional' },
            h('span', {}, `+ ${ad.descricao}`),
            h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px' } }, moeda(ad.valor),
              podeLancar ? h('button', { type: 'button', class: 'botao-mini', 'aria-label': `Remover ${ad.descricao}`, onclick: () => removerAdicional(a, ad) }, icone('x', 14)) : null))),
          h('hr', { class: 'divisor' }),
          h('div', { class: 'linha-info' }, h('span', {}, 'Total'), h('span', {}, moeda(a.total))),
          a.pagamentos.map(p => h('div', { class: 'linha-info' },
            h('span', {}, `${p.tipo === 'sinal' ? 'Sinal' : 'Pagamento'} (${nomeMetodo(p.metodo)}, ${dataCompleta(p.em)})`),
            h('span', { style: { color: 'var(--status-confirmado-texto)' } }, '− ' + moeda(p.valor))))
        ),
        // Produtos vendidos neste atendimento (só a dona vende)
        usuario.ehDona ? h('div', { class: 'card' },
          h('div', { class: 'card-titulo' }, h('h2', {}, 'Produtos da loja'),
            h('button', { type: 'button', class: 'btn btn-fantasma', onclick: () => abrirVenda({ clienteId: a.clienteId, agendamentoId: a.id, aoConcluir: carregar }) }, icone('sacola'), 'Vender')),
          vendas.length ? vendas.map(v => h('div', { class: 'linha-info' },
            h('span', {}, v.itens.map(i => `${i.qtd}× ${i.nome}`).join(', ')),
            h('span', { style: { color: v.faltaPagar > 0 ? 'var(--status-pendente-texto)' : 'inherit' } },
              v.faltaPagar > 0 ? `${moeda(v.total)} · pendente` : moeda(v.total))))
            : h('p', { class: 'texto-suave texto-pequeno' }, 'Ela levou algum produto? Registre aqui que o estoque baixa sozinho.')) : null,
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
          ? h('div', { class: 'falta-pagar' }, h('span', { style: { fontWeight: '700' } }, comPendencia ? 'Pendente' : 'Falta pagar'),
            h('strong', { class: comPendencia ? 'valor-pendente' : '' }, moeda(a.faltaPagar)))
          : h('div', { class: 'falta-pagar' }, h('span', { style: { fontWeight: '700' } }, 'Tudo pago'), h('span', { class: 'chip status-confirmado' }, `✓ ${moeda(a.total)}`)),
        a.status === 'pendente' ? h('div', { class: 'aviso aviso-atencao' }, icone('relogio'),
          h('span', {}, `A cliente ainda não pagou o sinal. O Pix expira às ${hora(a.pixExpiraEm)}.`)) : null,
        comPendencia ? h('div', { class: 'aviso aviso-atencao' }, icone('info'),
          h('span', {}, 'Atendimento fechado com valor em aberto. Quando a cliente pagar, registre aqui ou em Pendências.')) : null,
        (aberto || comPendencia) && a.faltaPagar > 0 ? blocoReceber(a, comPendencia) : null,
        aberto && a.faltaPagar > 0 ? h('button', { type: 'button', class: 'btn btn-perigo', onclick: async () => {
          const ok = await confirmar('Fechar com pendência?', `O atendimento é concluído e ${moeda(a.faltaPagar)} fica em Pendências até a cliente pagar.`, 'Fechar e deixar pendente', true);
          if (!ok) return;
          try { desenhar(await api.concluirComPendencia(a.id), vendas); toast('Atendimento concluído. Valor ficou em Pendências.'); } catch (e) { tratarErro(e); }
        } }, 'Fechar e deixar o resto pendente') : null,
        aberto && a.faltaPagar === 0 ? h('button', { type: 'button', class: 'btn btn-primario btn-grande', onclick: () => mudarStatus(a, 'concluido', 'Atendimento concluído.') }, 'Marcar como concluído') : null,
        aberto ? h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' } },
          h('button', { type: 'button', class: 'btn btn-secundario', onclick: async () => {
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

  async function removerAdicional(ag, ad) {
    if (!(await confirmar('Remover adicional?', `"${ad.descricao}" (${moeda(ad.valor)}) sai do total.`, 'Remover', true))) return;
    try { desenhar(await api.removerAdicional(ag.id, ad.id), vendas); toast('Adicional removido.'); } catch (e) { tratarErro(e); }
  }

  function modalAdicional(ag) {
    const fDesc = campo({ id: 'ad-desc', rotulo: 'O que foi', atributos: { maxlength: 80, placeholder: 'Ex.: 2 unhas quebradas (reconstrução)' } });
    const fValor = campo({ id: 'ad-valor', rotulo: 'Valor (R$)', tipo: 'number', atributos: { step: '0.01', min: '0.01', inputmode: 'decimal', placeholder: '10,00' } });
    abrirModal({
      titulo: 'Valor adicional',
      conteudo: h('div', { style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
        h('p', { class: 'texto-suave texto-pequeno' }, 'Use quando aparecer algo a mais no atendimento, como unha quebrada na manutenção. O valor soma no total.'),
        fDesc, fValor),
      acoes: [
        { texto: 'Cancelar' },
        { texto: 'Adicionar', classe: 'btn-primario', aoClicar: async () => {
          try {
            desenhar(await api.adicionarAdicional(ag.id, { descricao: fDesc.querySelector('input').value, valor: fValor.querySelector('input').value }), vendas);
            toast('Adicional lançado.', 'sucesso');
          } catch (e) { tratarErro(e); return false; }
        } }
      ]
    });
  }
}

function blocoReceber(a, ehPendencia) {
  const entradaValor = h('input', { type: 'number', step: '0.01', min: '0.01', max: String(a.faltaPagar), id: 'valor-recebido', class: 'entrada' });
  entradaValor.value = a.faltaPagar.toFixed(2);
  const textoBotao = (v) => v >= a.faltaPagar
    ? (ehPendencia ? `Receber ${moeda(v)} da pendência` : `Receber ${moeda(v)} e concluir`)
    : `Receber ${moeda(v)} (parcial)`;
  const botao = h('button', { type: 'button', class: 'btn btn-primario btn-grande btn-bloco' }, textoBotao(a.faltaPagar));
  entradaValor.addEventListener('input', () => { botao.textContent = textoBotao(Number(entradaValor.value) || 0); });
  const pilulas = h('div', { class: 'pilulas', role: 'group', 'aria-label': 'Forma de pagamento' },
    METODOS_PAGAMENTO.map(m => h('button', {
      type: 'button', class: 'pilula', 'aria-pressed': String(m.valor === metodo),
      onclick: (e) => { metodo = m.valor; pilulas.querySelectorAll('.pilula').forEach(b => b.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); }
    }, m.texto)));
  botao.addEventListener('click', async () => {
    botao.disabled = true;
    try {
      const atualizado = await api.registrarPagamento(a.id, { metodo, valor: Number(entradaValor.value) });
      toast(atualizado.faltaPagar === 0 ? 'Pagamento recebido. Tudo certo!' : 'Pagamento parcial registrado.', 'sucesso');
      carregar();
    } catch (e) { tratarErro(e); botao.disabled = false; }
  });
  return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
    h('span', { class: 'rotulo' }, ehPendencia ? 'Como ela pagou a pendência?' : 'Como ela pagou o restante?'), pilulas,
    h('div', { class: 'campo' }, h('label', { for: 'valor-recebido' }, 'Valor recebido (R$)'), entradaValor),
    botao);
}

async function mudarStatus(a, status, mensagem) {
  try {
    await api.alterarStatus(a.id, status);
    toast(mensagem, 'sucesso');
    carregar();
  } catch (e) { tratarErro(e); }
}
