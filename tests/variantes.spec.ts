import { expect, test } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { huellaDe } from '../scripts/huella-variantes.mjs';
import { PRODUCTOS } from '../src/app/data/productos.data';
import { rutaVariante } from '../src/app/utils/ruta-variante';

test('los colores pintados de antemano están completos y al día (si falla: node scripts/generar_variantes.mjs)', () => {
  const huellas = JSON.parse(readFileSync('public/variantes/huellas.json', 'utf8')) as Record<string, string>;
  const viejas = PRODUCTOS.filter((p) => p.recorte && p.colores.length).filter(
    (p) => huellas[p.slug] !== huellaDe(p, '.') || p.colores.some((c) => [false, true].some((p3) => !existsSync('public' + rutaVariante(p.recorte!, c.hex, p3)))),
  );
  expect(viejas.map((p) => p.nombre)).toEqual([]);
});
