// ==========================================================
// REGRAS DE MENSAGENS — monta o texto final dos modelos.
// O modelo usa "variáveis" entre chaves: {nome}, {data}, {hora}...
// ==========================================================

export const VARIAVEIS_DISPONIVEIS = [
  { chave: 'nome', descricao: 'Primeiro nome da cliente' },
  { chave: 'servico', descricao: 'Serviço(s) agendado(s)' },
  { chave: 'profissional', descricao: 'Quem vai atender' },
  { chave: 'data', descricao: 'Data do atendimento' },
  { chave: 'hora', descricao: 'Horário' },
  { chave: 'endereco', descricao: 'Endereço do studio' },
  { chave: 'mapa', descricao: 'Link do mapa' },
  { chave: 'restante', descricao: 'Valor a pagar no dia' }
];

export const TIPOS_MENSAGEM = {
  confirmacao: { titulo: 'Confirmação do agendamento', quando: 'Logo após o pagamento do sinal' },
  lembrete: { titulo: 'Lembrete', quando: '1 dia antes do horário' },
  aniversario: { titulo: 'Aniversário', quando: 'No dia do aniversário, de manhã' },
  retorno: { titulo: 'Convite para voltar', quando: '21 dias após o último atendimento' }
};

/** Troca {nome} pelo valor. Variável desconhecida fica como está. */
export function preencherModelo(modelo, valores) {
  return String(modelo || '').replace(/\{(\w+)\}/g, (inteiro, chave) =>
    Object.prototype.hasOwnProperty.call(valores, chave) ? String(valores[chave]) : inteiro);
}
