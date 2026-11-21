// ==========================================================
// IMAGEM — reduz a foto antes de guardar.
//
// Uma foto de celular tem 3 a 5 MB. Guardar isso cheio é lento
// e, na demonstração, estoura o espaço do navegador (localStorage
// guarda só uns 5 MB no total). Por isso redimensionamos para no
// máximo 1080 px e comprimimos em JPEG.
//
// No sistema real (back-end), a foto vai para um armazenamento
// de arquivos e o banco guarda só o endereço dela.
// ==========================================================
export function reduzirImagem(arquivo, ladoMaximo = 1080, qualidade = 0.8) {
  return new Promise((resolver, rejeitar) => {
    const leitor = new FileReader();
    leitor.onerror = () => rejeitar(new Error('Não foi possível ler a foto.'));
    leitor.onload = () => {
      const img = new Image();
      img.onerror = () => rejeitar(new Error('Arquivo de imagem inválido.'));
      img.onload = () => {
        const escala = Math.min(1, ladoMaximo / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * escala);
        canvas.height = Math.round(img.height * escala);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolver(canvas.toDataURL('image/jpeg', qualidade));
      };
      img.src = leitor.result;
    };
    leitor.readAsDataURL(arquivo);
  });
}
