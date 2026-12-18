import { LineaCotizacion } from '../models/pedido.model';

/** Nombre del color que equivale a la prenda tal como viene de fábrica. */
export const COLOR_ORIGINAL = 'Original';

/** Nombre de cada color en singular y plural ("1 naranja", "10 naranjas"). */
const NOMBRES: Readonly<Record<string, readonly [string, string]>> = {
  [COLOR_ORIGINAL]: ['predeterminada', 'predeterminadas'],
  Azul: ['azul', 'azules'],
  Naranja: ['naranja', 'naranjas'],
  Amarillo: ['amarilla', 'amarillas'],
  Verde: ['verde', 'verdes'],
  Rojo: ['roja', 'rojas'],
  Negro: ['negra', 'negras'],
};

/** "10 naranjas", "1 azul": piezas de un color con su nombre en el número correcto. */
export function piezasDeColor(color: string, n: number): string {
  const [singular, plural] = NOMBRES[color] ?? [color.toLowerCase(), color.toLowerCase()];
  return `${n} ${n === 1 ? singular : plural}`;
}

/** "10 naranjas, 22 azules" */
export function detalleLineas(lineas: readonly LineaCotizacion[]): string {
  return lineas.map((l) => piezasDeColor(l.color, l.cantidad)).join(', ');
}

/** Fondo CSS del botón «Predeterminado»: los colores de fábrica en franjas verticales iguales, de cortes rectos; null si no se conocen. */
export function muestraOriginal(p: { originales?: readonly string[] }): string | null {
  const c = p.originales;
  if (!c?.length) return null;
  if (c.length === 1) return c[0];
  const paso = 100 / c.length;
  return `linear-gradient(90deg, ${c.map((h, i) => `${h} 0 ${((i + 1) * paso).toFixed(2)}%`).join(', ')})`;
}
