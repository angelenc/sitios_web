/**
 * Realce en pantallas de gama amplia: el color de la prenda se escribe con los mismos números, pero como Display-P3
 * (se ve más intenso); lo que viene de la foto se convierte de forma exacta para verse igual. En sRGB no se usa.
 */
let lienzoP3: boolean | undefined;

/** Pantalla P3 y lienzo display-p3 disponibles. */
export function usaP3(): boolean {
  if (typeof matchMedia !== 'function' || !matchMedia('(color-gamut: p3)').matches) return false;
  lienzoP3 ??= document.createElement('canvas').getContext('2d', { colorSpace: 'display-p3' })?.getContextAttributes?.().colorSpace === 'display-p3';
  return lienzoP3;
}

/** Color de una muestra con los números del hex leídos como P3; null en sRGB (la muestra usa el hex). */
export function muestraP3(hex: string): string | null {
  if (!usaP3()) return null;
  const canales = [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(4));
  return `color(display-p3 ${canales.join(' ')})`;
}

const LINEAL = Float32Array.from({ length: 256 }, (_, i) => {
  const v = i / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});
const CURVA = Uint8Array.from({ length: 4096 }, (_, i) => {
  const l = i / 4095;
  return Math.round(255 * (l <= 0.0031308 ? 12.92 * l : 1.055 * l ** (1 / 2.4) - 0.055));
});

/** Convierte de sRGB a Display-P3 (mismo color visible) los píxeles RGBA que `pintado` no marca. */
export function conservarEnP3(px: Uint8ClampedArray, pintado: Uint8Array): void {
  for (let i = 0; i < pintado.length; i++) {
    const k = i * 4;
    if (pintado[i] || !px[k + 3]) continue;
    const r = LINEAL[px[k]];
    const g = LINEAL[px[k + 1]];
    const b = LINEAL[px[k + 2]];
    px[k] = CURVA[Math.round(4095 * (0.8224621 * r + 0.177538 * g))];
    px[k + 1] = CURVA[Math.round(4095 * (0.0331941 * r + 0.9668059 * g))];
    px[k + 2] = CURVA[Math.round(4095 * Math.min(1, 0.0170827 * r + 0.0723974 * g + 0.9105199 * b))];
  }
}
