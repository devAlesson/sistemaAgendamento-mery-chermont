// ==========================================================
// DADOS INICIAIS DA DEMONSTRAÇÃO
//
// Tudo aqui é FICTÍCIO, exceto onde está marcado [REAL].
// Itens marcados [AJUSTAR COM A MERY] precisam da informação dela.
//
// Os agendamentos são criados com datas relativas a "hoje",
// para a demonstração sempre parecer viva, em qualquer dia.
// ==========================================================
import { isoDia, juntarDiaHora } from '../utils/formato.js';
import { calcularSinal, totalServicos, duracaoServicos, precoServico } from '../regras/pagamento.js';

export const VERSAO_DADOS = 6;

export function gerarDadosIniciais(agora = new Date()) {
  const config = {
    nomeNegocio: 'Mery Chermont', // [REAL]
    subtitulo: 'Nails',
    profissao: 'Manicure · Nail designer', // [REAL]
    instagram: 'mery_chermont', // [REAL]
    endereco: {
      rua: '[Rua e número]',              // [AJUSTAR COM A MERY]
      bairro: 'Miritizal',                // [REAL]
      cidade: 'Muaná, PA',                // [REAL]
      referencia: 'Loja com porta de vidro e bandeira preta na frente.', // [REAL]
      mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Miritizal+Muan%C3%A1+PA' // [AJUSTAR] trocar pelo link exato
    },
    // Os horários agora ficam em cada profissional (lá embaixo).
    folgas: [],                       // dias em que o STUDIO inteiro fecha: ['2026-12-25']
    sinalPercentual: 30,              // [REAL]
    toleranciaMinutos: 10,            // [REAL]
    prazoPagamentoMinutos: 30,        // tempo para pagar o Pix antes de liberar o horário
    cancelamentoHoras: 24,            // [AJUSTAR COM A MERY]
    antecedenciaMinimaHoras: 2,       // [AJUSTAR COM A MERY]
    diasAFrente: 30                   // até quantos dias à frente a cliente pode marcar
  };

  // [REAL] os três primeiros serviços e preços vieram da página que ela usa hoje.
  const servicos = [
    { id: 'srv1', nome: 'Alongamento ou manutenção Mold F1 com esmaltação em gel', categoria: 'Gel', tom: 'rosa', icone: 'estrela',
      duracaoMinutos: 140, preco: 149.99, ativo: true,
      descricao: 'Alongamento feito com molde F1 e gel, com esmaltação em gel inclusa. Também serve para manutenção de quem já tem o alongamento.',
      inclui: ['Preparo e cutilagem', 'Alongamento no formato escolhido', 'Esmaltação em gel'] },
    { id: 'srv2', nome: 'Unhas de fibra', categoria: 'Fibra', tom: 'lilas', icone: 'estrela',
      duracaoMinutos: 120, preco: 184.99, ativo: true,
      descricao: 'Alongamento com fibra de vidro: resultado natural, fino e resistente.',
      inclui: ['Preparo e cutilagem', 'Aplicação da fibra', 'Lixamento e acabamento'] },
    { id: 'srv3', nome: 'Manutenção de fibra com esmaltação em gel', categoria: 'Fibra', tom: 'pessego', icone: 'estrela',
      duracaoMinutos: 120, preco: 139.99, ativo: true, // [AJUSTAR COM A MERY] preço e tempo
      descricao: 'Manutenção do alongamento em fibra, com nova esmaltação em gel.',
      inclui: ['Correção do crescimento', 'Reforço da estrutura', 'Esmaltação em gel'] },
    { id: 'srv4', nome: 'Manicure', categoria: 'Mãos', tom: 'menta', icone: 'maos',
      duracaoMinutos: 45, preco: 30, ativo: true,
      descricao: 'Cutilagem, lixamento e esmaltação tradicional.',
      inclui: ['Cutilagem', 'Lixamento', 'Esmaltação'] },
    { id: 'srv5', nome: 'Pedicure', categoria: 'Pés', tom: 'rosa', icone: 'gota',
      duracaoMinutos: 60, preco: 35, ativo: true,
      descricao: 'Cuidado completo dos pés com esmaltação tradicional.',
      inclui: ['Cutilagem', 'Lixamento', 'Esmaltação'] }
  ];

  // ---------- Profissionais ----------
  // A dona tem acesso total ao painel. As outras profissionais só veem a própria agenda.
  // SIMULADO: a senha fica aqui só na demonstração. No sistema real, o servidor
  // guarda apenas o HASH da senha (bcrypt/argon2), nunca a senha em si.
  const expediente = (abre, fecha, intervalo = null) => ({ abre, fecha, intervalo });
  const profissionais = [
    {
      id: 'p1', nome: 'Mery Chermont', papel: 'dona', usuario: 'mery', senhaDemo: 'mery2026', foto: null, ativo: true, cor: 'rosa',
      servicoIds: servicos.map(s => s.id), // a dona faz todos
      // 0 = domingo ... 6 = sábado. null = não atende. [AJUSTAR COM A MERY]
      horarios: {
        0: null,
        1: expediente('08:00', '19:00', { inicio: '12:00', fim: '13:00' }),
        2: expediente('08:00', '19:00', { inicio: '12:00', fim: '13:00' }),
        3: expediente('08:00', '19:00', { inicio: '12:00', fim: '13:00' }),
        4: expediente('08:00', '19:00', { inicio: '12:00', fim: '13:00' }),
        5: expediente('08:00', '19:00', { inicio: '12:00', fim: '13:00' }),
        6: expediente('08:00', '15:00')
      }
    },
    {
      id: 'p2', nome: 'Ana Beatriz', papel: 'profissional', usuario: 'ana', senhaDemo: 'ana2026', foto: null, ativo: true, cor: 'azul', // FICTÍCIA
      servicoIds: ['srv4', 'srv5'], // faz só manicure e pedicure
      precos: { srv4: 25, srv5: 30 }, // preço dela é diferente do da Mery (FICTÍCIO)
      horarios: {
        0: null, 1: null,
        2: expediente('08:00', '17:00', { inicio: '12:00', fim: '13:00' }),
        3: expediente('08:00', '17:00', { inicio: '12:00', fim: '13:00' }),
        4: expediente('08:00', '17:00', { inicio: '12:00', fim: '13:00' }),
        5: expediente('08:00', '17:00', { inicio: '12:00', fim: '13:00' }),
        6: expediente('08:00', '15:00')
      }
    }
  ];

  const nomes = [
    ['Juliana Reis', '91999990001'], ['Carla Souza', '91999990002'], ['Bianca Lima', '91999990003'],
    ['Fernanda Melo', '91999990004'], ['Ana Paula Costa', '91999990005'], ['Patrícia Nunes', '91999990006'],
    ['Larissa Pinheiro', '91999990007'], ['Renata Alves', '91999990008']
  ];
  const ano = agora.getFullYear();
  const aniversario = (diasAPartirDeHoje, idade) => {
    const d = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + diasAPartirDeHoje);
    return isoDia(new Date(ano - idade, d.getMonth(), d.getDate()));
  };
  const nascimentos = [aniversario(40, 29), aniversario(2, 34), aniversario(120, 26), aniversario(0, 31),
    aniversario(200, 41), aniversario(5, 23), aniversario(300, 37), aniversario(90, 30)];

  const clientes = nomes.map(([nome, telefone], i) => ({
    id: 'cli' + (i + 1), nome, telefone, nascimento: nascimentos[i],
    consentimentoMensagens: true, criadoEm: new Date(ano - 1, i, 10).toISOString(),
    observacoes: ['Prefere formato amendoado, tons nude.', '', 'Gosta de francesinha.', '', '', 'Alergia a cola? Perguntar antes.', '', ''][i],
    restrita: false, restricaoMotivo: '', restricaoEm: null
  }));
  // Uma cliente com restrição, para demonstrar o recurso
  clientes[7].restrita = true;
  clientes[7].restricaoMotivo = 'Faltou 3 vezes sem avisar (ago, set e out).';
  clientes[7].restricaoEm = new Date(agora.getTime() - 20 * 86400000).toISOString();

  // ---------- Agendamentos ----------
  const agendamentos = [];
  let seq = 1;
  // opcoes.pendente = atendimento concluído, mas a cliente ficou devendo parte (vai para Pendências)
  // opcoes.adicional = { descricao, valor } lançado no fechamento
  const criar = (diasOffset, horaTexto, clienteIdx, servicoIds, statusForcado, opcoes = {}) => {
    const dia = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + diasOffset);
    const inicio = juntarDiaHora(isoDia(dia), horaTexto);
    const servs = servicos.filter(s => servicoIds.includes(s.id));
    // Manicure/pedicure vão para a Ana; o resto fica com a Mery
    const profissionalId = servicoIds.every(id => ['srv4', 'srv5'].includes(id)) ? 'p2' : 'p1';
    const prof = profissionais.find(p => p.id === profissionalId);
    // "itens" guarda o preço do dia: se o preço mudar depois, o histórico não muda
    const itens = servs.map(s => ({ servicoId: s.id, nome: s.nome, preco: precoServico(s, prof) }));
    const adicionais = opcoes.adicional ? [{ id: 'ad' + seq, ...opcoes.adicional, em: inicio.toISOString() }] : [];
    const total = Math.round((totalServicos(servs, prof) + adicionais.reduce((t, x) => t + x.valor, 0)) * 100) / 100;
    const sinal = calcularSinal(totalServicos(servs, prof), config.sinalPercentual);
    const fim = new Date(inicio.getTime() + duracaoServicos(servs) * 60000);
    const status = statusForcado || (fim < agora ? 'concluido' : 'confirmado');
    const pagamentos = [];
    const criadoEm = new Date(inicio.getTime() - 3 * 86400000).toISOString();
    if (status !== 'pendente') pagamentos.push({ tipo: 'sinal', valor: sinal, metodo: 'pix', em: criadoEm });
    if (status === 'concluido' && !opcoes.pendente) pagamentos.push({ tipo: 'restante', valor: Math.round((total - sinal) * 100) / 100, metodo: ['pix', 'dinheiro', 'cartao'][seq % 3], em: fim.toISOString() });
    agendamentos.push({
      id: 'ag' + (seq++), clienteId: clientes[clienteIdx].id, servicoIds, profissionalId, itens, adicionais,
      inicio: inicio.toISOString(), fim: fim.toISOString(),
      total, sinal, status, pagamentos, criadoEm,
      pixExpiraEm: status === 'pendente' ? new Date(agora.getTime() + 20 * 60000).toISOString() : null,
      origem: 'online'
    });
  };
  // Passado (para o financeiro ter números)
  criar(-9, '09:00', 0, ['srv1']); criar(-8, '14:00', 1, ['srv4', 'srv5']); criar(-7, '10:00', 2, ['srv2']);
  criar(-6, '08:00', 3, ['srv4']); criar(-5, '15:00', 4, ['srv3']); criar(-4, '09:30', 5, ['srv1']);
  criar(-3, '13:00', 6, ['srv5']); criar(-2, '10:00', 0, ['srv1'], null, { pendente: true, adicional: { descricao: '2 unhas quebradas (reconstrução)', valor: 20 } }); criar(-1, '08:00', 1, ['srv2']);
  criar(-1, '14:00', 7, ['srv4'], 'faltou');
  // Hoje
  criar(0, '08:00', 4, ['srv4']); criar(0, '09:00', 2, ['srv1']); criar(0, '13:30', 0, ['srv4', 'srv5']);
  criar(0, '16:00', 3, ['srv5'], 'pendente');
  // Próximos dias
  criar(1, '09:00', 5, ['srv2']); criar(1, '14:00', 1, ['srv4']); criar(2, '10:00', 6, ['srv3']);
  criar(3, '08:00', 2, ['srv4', 'srv5']); criar(4, '15:00', 0, ['srv1']);

  const bloqueioDia = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 2);
  const bloqueios = [{
    id: 'blq1', profissionalId: 'p1', motivo: 'Compromisso pessoal',
    inicio: juntarDiaHora(isoDia(bloqueioDia), '13:00').toISOString(),
    fim: juntarDiaHora(isoDia(bloqueioDia), '15:00').toISOString()
  }];

  const portfolio = [
    ['Francesinha rosé', 'Gel', 'srv1', 'rosa'], ['Fibra natural', 'Fibra', 'srv2', 'lilas'],
    ['Amendoada nude', 'Gel', 'srv1', 'pessego'], ['Nail art floral', 'Nail art', 'srv1', 'menta'],
    ['Baby boomer', 'Fibra', 'srv2', 'rosa'], ['Glitter champagne', 'Nail art', 'srv1', 'lilas'],
    ['Pés delicados', 'Pés', 'srv5', 'pessego'], ['Quadrada vermelha', 'Gel', 'srv1', 'menta'],
    ['Manutenção fibra', 'Fibra', 'srv3', 'rosa']
  ].map(([titulo, categoria, servicoId, tom], i) => ({
    id: 'pf' + (i + 1), titulo, categoria, servicoId, tom, imagem: null,
    criadoEm: new Date(agora.getTime() - i * 86400000 * 4).toISOString()
  }));

  const produtos = [
    { id: 'pr1', nome: 'Óleo de cutícula 15 ml', categoria: 'Cuidados', preco: 25, estoque: 2, ativo: true, foto: null, descricao: 'Hidrata e fortalece as cutículas.' },
    { id: 'pr2', nome: 'Esmalte nude rosé', categoria: 'Esmaltes', preco: 18, estoque: 4, ativo: true, foto: null, descricao: 'A cor mais pedida do studio.' },
    { id: 'pr3', nome: 'Kit lixas premium', categoria: 'Acessórios', preco: 15, estoque: 10, ativo: true, foto: null, descricao: '3 lixas de gramaturas diferentes.' },
    { id: 'pr4', nome: 'Creme para mãos', categoria: 'Cuidados', preco: 32, estoque: 7, ativo: true, foto: null, descricao: 'Toque seco, perfume suave.' },
    { id: 'pr5', nome: 'Base fortalecedora', categoria: 'Esmaltes', preco: 22, estoque: 0, ativo: true, foto: null, descricao: 'Para unhas fracas e quebradiças.' },
    { id: 'pr6', nome: 'Esmalte vermelho clássico', categoria: 'Esmaltes', preco: 18, estoque: 6, ativo: true, foto: null, descricao: 'Vermelho que não sai de moda.' }
  ];

  // Vendas da loja (FICTÍCIAS), para o relatório ter números
  const vendas = [
    { dias: -6, itens: [['pr2', 1], ['pr3', 1]], cliente: 3, metodo: 'pix' },
    { dias: -3, itens: [['pr4', 1]], cliente: null, metodo: 'dinheiro' },
    { dias: -1, itens: [['pr1', 1]], cliente: 1, metodo: 'cartao' },
    { dias: -1, itens: [['pr2', 2]], cliente: 6, metodo: null } // ficou pendente
  ].map((v, n) => {
    const itens = v.itens.map(([id, qtd]) => { const p = produtos.find(x => x.id === id); return { produtoId: id, nome: p.nome, preco: p.preco, qtd }; });
    const total = itens.reduce((t, x) => t + x.preco * x.qtd, 0);
    const em = new Date(agora.getTime() + v.dias * 86400000).toISOString();
    return { id: 'vd' + (n + 1), itens, total, clienteId: v.cliente === null ? null : clientes[v.cliente].id, agendamentoId: null,
      pagamentos: v.metodo ? [{ valor: total, metodo: v.metodo, em }] : [], status: 'ativa', em };
  });

  const modelos = {
    confirmacao: 'Oi, {nome}! Seu horário está confirmado: {servico} com {profissional}, {data} às {hora}. No dia, falta pagar {restante}. Endereço: {endereco} — {mapa}. Até lá!',
    lembrete: 'Oi, {nome}! Passando para lembrar do seu horário amanhã, {data} às {hora}. Temos tolerância de 10 minutos. Como chegar: {mapa}',
    aniversario: 'Feliz aniversário, {nome}! Para comemorar, você ganha 15% de desconto em qualquer serviço este mês. É só agendar pelo link.',
    retorno: 'Oi, {nome}! Já faz um tempinho desde a sua última visita. Que tal deixar as unhas lindas de novo? Agende pelo link.'
  };

  return {
    versao: VERSAO_DADOS,
    config, servicos, profissionais, clientes, vendas, agendamentos, bloqueios, portfolio, produtos,
    modelos, mensagensEnviadas: [], codigosVerificacao: {}, tentativasEnvio: {}
  };
}
