// ==========================================================
// VALIDAÇÃO — confere se o que foi digitado faz sentido.
//
// IMPORTANTE: validar no navegador é para AJUDAR a usuária
// (mostrar o erro na hora). Quem GARANTE a segurança é o servidor,
// que vai repetir estas mesmas checagens na fase do back-end,
// porque qualquer pessoa pode burlar o JavaScript do navegador.
//
// Cada função devolve null se está tudo certo, ou o texto do erro.
// ==========================================================
import { soNumeros } from './formato.js';

export function validarTelefone(texto) {
  const n = soNumeros(texto);
  if (!n) return 'Informe seu WhatsApp.';
  if (n.length !== 11 || n[2] !== '9') return 'Digite o número com DDD, ex.: (91) 98888-7777.';
  return null;
}

export function validarNome(texto) {
  const t = String(texto || '').trim();
  if (t.length < 3) return 'Informe o nome completo.';
  if (t.length > 80) return 'Nome muito longo.';
  if (!/^[\p{L}\s'.-]+$/u.test(t)) return 'Use apenas letras no nome.';
  return null;
}

export function validarNascimento(isoDiaTexto) {
  if (!isoDiaTexto) return 'Informe a data de nascimento.';
  const d = new Date(isoDiaTexto + 'T12:00:00');
  if (isNaN(d)) return 'Data inválida.';
  const hoje = new Date();
  const idade = hoje.getFullYear() - d.getFullYear();
  if (d > hoje) return 'A data não pode estar no futuro.';
  if (idade > 110) return 'Confira o ano de nascimento.';
  return null;
}

export function validarPreco(valor) {
  const n = Number(valor);
  if (valor === '' || valor === null || isNaN(n)) return 'Informe o preço.';
  if (n <= 0) return 'O preço precisa ser maior que zero.';
  if (n > 10000) return 'Confira o valor.';
  return null;
}

export function validarDuracao(minutos) {
  const n = Number(minutos);
  if (!n || n < 10) return 'Informe a duração (mínimo 10 min).';
  if (n > 600) return 'Duração muito longa.';
  if (n % 5 !== 0) return 'Use múltiplos de 5 minutos.';
  return null;
}

export function validarTextoObrigatorio(texto, nomeCampo, max = 500) {
  const t = String(texto || '').trim();
  if (!t) return `Informe ${nomeCampo}.`;
  if (t.length > max) return `Máximo de ${max} caracteres.`;
  return null;
}

/** Só aceita imagem de verdade e com tamanho razoável */
export const TIPOS_IMAGEM = ['image/jpeg', 'image/png', 'image/webp'];
export const TAMANHO_MAX_IMAGEM = 3 * 1024 * 1024; // 3 MB

export function validarImagem(arquivo) {
  if (!arquivo) return 'Escolha uma foto.';
  if (!TIPOS_IMAGEM.includes(arquivo.type)) return 'Envie uma foto JPG, PNG ou WEBP.';
  if (arquivo.size > TAMANHO_MAX_IMAGEM) return 'A foto pode ter no máximo 3 MB.';
  return null;
}
