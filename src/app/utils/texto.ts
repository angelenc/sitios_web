/** Minúsculas sin acentos, para comparar búsquedas ("camisa" encuentra "Camisa"). */
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

/** Valor de un <input> o <textarea> desde un evento del template. */
export function valor(evento: Event): string {
  return (evento.target as HTMLInputElement).value;
}
