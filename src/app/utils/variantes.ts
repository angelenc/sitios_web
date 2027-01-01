import { CapaPrenda } from '../models/producto.model';
import { cargar, colorearPrenda } from './colorear';
import { usaP3 } from './p3';
import { rutaVariante } from './ruta-variante';

/** true si la persona pidió gastar menos datos: los colores se piden solo al tocarlos. */
export const ahorraDatos = (): boolean => !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

/** Descargas en curso o hechas. Se guarda la imagen para que el navegador no la suelte antes de usarla. */
const descargas = new Map<string, Promise<HTMLImageElement>>();

function descargar(ruta: string): Promise<HTMLImageElement> {
  let descarga = descargas.get(ruta);
  if (!descarga) {
    descarga = cargar(ruta);
    descarga.catch(() => descargas.delete(ruta)); // pudo ser la red: la próxima vez se vuelve a pedir
    descargas.set(ruta, descarga);
  }
  return descarga;
}

export function precargarVariante(src: string, hex: string): void {
  descargar(rutaVariante(src, hex, usaP3())).catch(() => undefined);
}

/**
 * URL de la prenda en ese color, ya descargada. Viene pintada de antemano (scripts/generar_variantes.mjs); si falta el
 * archivo o el navegador no lee AVIF, se pinta aquí, que tarda más.
 */
export function varianteDe(src: string, hex: string, capas: readonly CapaPrenda[]): Promise<string> {
  const ruta = rutaVariante(src, hex, usaP3());
  return descargar(ruta).then(
    () => ruta,
    () => colorearPrenda(src, hex, capas),
  );
}
