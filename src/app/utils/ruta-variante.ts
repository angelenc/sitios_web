/** Imagen ya pintada de una prenda en un color: `/polos-recorte/trimen.webp` → `/variantes/polos/trimen-1d4ed8.avif`. */
export function rutaVariante(src: string, hex: string, p3: boolean): string {
  return src.replace(/^\/(.+)-recorte\/(.+)\.\w+$/, `/variantes/$1/$2-${hex.slice(1).toLowerCase()}${p3 ? '-p3' : ''}.avif`);
}
