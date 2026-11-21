// ==========================================================
// TELA: CONFIGURAÇÕES — endereço, horários e regras do negócio.
// ==========================================================
import * as api from '../../api/index.js';
import { h, preencher, icone, toast, campo } from '../../utils/dom.js';
import { dataCompleta, diaParaData } from '../../utils/formato.js';
import { montarPainel, tratarErro } from './layout.js';

const { conteudo, acoes } = montarPainel({ pagina: 'configuracoes', titulo: 'Configurações' });
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
let config;

carregar();

async function carregar() {
  try { config = await api.obterConfig(); desenhar(); } catch (e) { tratarErro(e); }
}

function desenhar() {
  const e = config.endereco;
  const f = {
    rua: campo({ id: 'cf-rua', rotulo: 'Rua e número', valor: e.rua, atributos: { maxlength: 100 } }),
    bairro: campo({ id: 'cf-bairro', rotulo: 'Bairro', valor: e.bairro, atributos: { maxlength: 60 } }),
    cidade: campo({ id: 'cf-cidade', rotulo: 'Cidade', valor: e.cidade, atributos: { maxlength: 60 } }),
    referencia: campo({ id: 'cf-ref', rotulo: 'Ponto de referência', tipo: 'textarea', valor: e.referencia, atributos: { maxlength: 200 },
      dica: 'Quanto mais detalhe, menos cliente perdida. Ex.: cor da fachada, perto de quê.' }),
    mapsUrl: campo({ id: 'cf-maps', rotulo: 'Link do Google Maps', tipo: 'url', valor: e.mapsUrl,
      dica: 'No Google Maps, toque no local > Compartilhar > Copiar link.' }),
    instagram: campo({ id: 'cf-insta', rotulo: 'Instagram (sem @)', valor: config.instagram, atributos: { maxlength: 30 } }),
    sinal: campo({ id: 'cf-sinal', rotulo: 'Sinal (%)', tipo: 'number', valor: config.sinalPercentual, atributos: { min: 0, max: 100 } }),
    tolerancia: campo({ id: 'cf-tol', rotulo: 'Tolerância (min)', tipo: 'number', valor: config.toleranciaMinutos, atributos: { min: 0, max: 60 } }),
    prazo: campo({ id: 'cf-prazo', rotulo: 'Prazo para pagar o Pix (min)', tipo: 'number', valor: config.prazoPagamentoMinutos, atributos: { min: 5, max: 120 } }),
    cancel: campo({ id: 'cf-cancel', rotulo: 'Cancelamento até (horas antes)', tipo: 'number', valor: config.cancelamentoHoras, atributos: { min: 0, max: 168 } }),
    antecedencia: campo({ id: 'cf-ant', rotulo: 'Antecedência mínima para marcar (h)', tipo: 'number', valor: config.antecedenciaMinimaHoras, atributos: { min: 0, max: 72 } }),
    diasFrente: campo({ id: 'cf-dias', rotulo: 'Agenda aberta por (dias)', tipo: 'number', valor: config.diasAFrente, atributos: { min: 7, max: 90 } })
  };

  const linhasHorario = Object.keys(DIAS).map(i => {
    const hh = config.horarios[i];
    const aberto = h('input', { type: 'checkbox', id: 'cf-ab-' + i, checked: !!hh });
    const abre = h('input', { type: 'time', class: 'entrada', value: hh?.abre || '08:00', 'aria-label': `${DIAS[i]} abre`, disabled: !hh });
    const fecha = h('input', { type: 'time', class: 'entrada', value: hh?.fecha || '18:00', 'aria-label': `${DIAS[i]} fecha`, disabled: !hh });
    aberto.addEventListener('change', () => { abre.disabled = fecha.disabled = !aberto.checked; });
    return { i, aberto, abre, fecha, el: h('div', { style: { display: 'grid', gridTemplateColumns: 'minmax(96px, 1fr) minmax(0, 1fr) minmax(0, 1fr)', gap: '8px', alignItems: 'center' } },
      h('label', { class: 'linha-check', for: 'cf-ab-' + i, style: { alignItems: 'center' } }, aberto, h('strong', {}, DIAS[i])), abre, fecha) };
  });

  const folgas = [...(config.folgas || [])];
  const listaFolgas = h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap' } });
  const desenharFolgas = () => preencher(listaFolgas, folgas.length ? folgas.sort().map(d => h('button', {
    type: 'button', class: 'chip chip-variavel', 'aria-label': `Remover folga ${dataCompleta(diaParaData(d))}`,
    onclick: () => { folgas.splice(folgas.indexOf(d), 1); desenharFolgas(); }
  }, `${dataCompleta(diaParaData(d))} ✕`)) : h('span', { class: 'texto-suave texto-pequeno' }, 'Nenhuma folga marcada.'));
  desenharFolgas();
  const novaFolga = h('input', { type: 'date', class: 'entrada', 'aria-label': 'Data da folga', style: { width: 'auto' } });

  const salvar = async () => {
    const valor = (c) => c.querySelector('input, textarea').value;
    const horarios = {};
    for (const l of linhasHorario) horarios[l.i] = l.aberto.checked ? { abre: l.abre.value, fecha: l.fecha.value } : null;
    const mapsUrl = valor(f.mapsUrl).trim();
    if (mapsUrl && !/^https:\/\//.test(mapsUrl)) { toast('O link do mapa precisa começar com https://', 'erro'); return; }
    try {
      config = await api.salvarConfig({
        endereco: { rua: valor(f.rua).trim(), bairro: valor(f.bairro).trim(), cidade: valor(f.cidade).trim(), referencia: valor(f.referencia).trim(), mapsUrl },
        instagram: valor(f.instagram).replace(/^@/, '').trim(),
        horarios, folgas,
        sinalPercentual: Number(valor(f.sinal)), toleranciaMinutos: Number(valor(f.tolerancia)),
        prazoPagamentoMinutos: Number(valor(f.prazo)), cancelamentoHoras: Number(valor(f.cancel)),
        antecedenciaMinimaHoras: Number(valor(f.antecedencia)), diasAFrente: Number(valor(f.diasFrente))
      });
      toast('Configurações salvas.', 'sucesso');
    } catch (err) { tratarErro(err); }
  };
  preencher(acoes, h('button', { type: 'button', class: 'btn btn-primario', onclick: salvar }, icone('check'), 'Salvar'));

  const bloco = (titulo, ...filhos) => h('section', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '12px' } }, h('h2', {}, titulo), ...filhos);

  preencher(conteudo,
    h('div', { class: 'duas-colunas' },
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px' } },
        bloco('Endereço e como chegar', f.rua, h('div', { class: 'grade-campos' }, f.bairro, f.cidade), f.referencia, f.mapsUrl,
          h('div', { class: 'aviso aviso-info' }, icone('foto'), h('span', {}, 'Fotos da fachada e da rua: na versão final, você envia por aqui.'))),
        bloco('Horário de funcionamento', h('p', { class: 'texto-suave texto-pequeno' }, 'Marque os dias que abre e o horário.'), linhasHorario.map(l => l.el)),
        bloco('Folgas e feriados', listaFolgas,
          h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } }, novaFolga,
            h('button', { type: 'button', class: 'btn btn-secundario', onclick: () => {
              if (novaFolga.value && !folgas.includes(novaFolga.value)) { folgas.push(novaFolga.value); desenharFolgas(); novaFolga.value = ''; }
            } }, 'Adicionar folga')))
      ),
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px' } },
        bloco('Regras do agendamento', h('div', { class: 'grade-campos' }, f.sinal, f.tolerancia, f.prazo, f.cancel, f.antecedencia, f.diasFrente)),
        bloco('Redes', f.instagram),
        bloco('Integrações',
          h('div', { class: 'linha-info' }, h('span', {}, 'Mercado Pago (Pix)'), h('span', { class: 'chip status-pendente' }, 'Simulado')),
          h('div', { class: 'linha-info' }, h('span', {}, 'WhatsApp oficial'), h('span', { class: 'chip status-pendente' }, 'Simulado')),
          h('p', { class: 'texto-suave texto-pequeno' }, 'As integrações reais são ligadas na fase do servidor. As senhas e chaves delas ficam só no servidor, nunca nesta tela.'))
      )
    )
  );
}
