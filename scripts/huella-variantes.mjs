import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const CODIGO = ['colorear', 'logos', 'p3'].map((n) => `src/app/utils/${n}.ts`);

/** Resumen de todo lo que decide cómo se ve una prenda pintada: su foto, su mapa de zonas, sus colores y capas, y el código. */
export function huellaDe(p, raiz) {
  const h = createHash('sha256');
  const mapa = p.recorte.replace('-recorte/', '-mascaras/').replace(/\.(webp|png)$/, '.png');
  for (const f of [p.recorte, mapa]) h.update(readFileSync(join(raiz, 'public', f)));
  // sin importar los fines de línea, que cambian de un equipo a otro
  for (const f of CODIGO) h.update(readFileSync(join(raiz, f), 'utf8').replaceAll('\r\n', '\n'));
  h.update(JSON.stringify([p.colores.map((c) => c.hex), p.capas ?? []]));
  return h.digest('hex').slice(0, 16);
}
