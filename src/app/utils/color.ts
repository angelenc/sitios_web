/** Oscurece un color hex (#rrggbb) en la proporción indicada (0 a 1). */
export function oscurecer(hex: string, cantidad: number): string {
  const n = parseInt(hex.slice(1), 16);
  const canal = (v: number) =>
    Math.round(v * (1 - cantidad))
      .toString(16)
      .padStart(2, '0');
  return `#${canal((n >> 16) & 255)}${canal((n >> 8) & 255)}${canal(n & 255)}`;
}
