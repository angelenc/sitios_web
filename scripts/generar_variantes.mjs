/**
 * Pinta por adelantado cada prenda en cada uno de sus colores, para que en la página aparezcan al instante.
 * Usa el mismo código de la página (src/app/utils/colorear.ts) y guarda public/variantes/<carpeta>/<clave>-<hex>[-p3].avif,
 * una para pantallas normales y otra para las de gama amplia. Anota en huellas.json con qué se hizo cada prenda.
 *
 * Correr después de cambiar una foto, un mapa de zonas, los colores o las capas de una prenda, o el pintado:
 *   node scripts/generar_variantes.mjs            solo lo que cambió (o --todo)
 * Necesita Python con Pillow 11.3 o más (AVIF). tests/variantes.spec.ts avisa si algo quedó desactualizado.
 */
import { spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from '@playwright/test';
import { huellaDe } from './huella-variantes.mjs';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLICO = join(RAIZ, 'public');
const DESTINO = join(PUBLICO, 'variantes');
const empaquetar = async (contenido, formato) =>
  (await build({ stdin: { contents: contenido, resolveDir: join(RAIZ, 'src/app'), loader: 'ts' }, bundle: true, write: false, format: formato, platform: formato === 'esm' ? 'node' : 'browser', logLevel: 'error' })).outputFiles[0].text;

const temporal = mkdtempSync(join(tmpdir(), 'variantes-'));
const datos = join(temporal, 'datos.mjs');
writeFileSync(datos, await empaquetar(`export { PRODUCTOS } from './data/productos.data'; export { rutaVariante } from './utils/ruta-variante';`, 'esm'));
const { PRODUCTOS, rutaVariante } = await import('file://' + datos.replaceAll('\\', '/'));

const registro = join(DESTINO, 'huellas.json');
const antes = existsSync(registro) && !process.argv.includes('--todo') ? JSON.parse(readFileSync(registro, 'utf8')) : {};
const prendas = PRODUCTOS.filter((p) => p.recorte && p.colores.length);
const huellas = Object.fromEntries(prendas.map((p) => [p.slug, huellaDe(p, RAIZ)]));
const archivos = (p) => [false, true].flatMap((p3) => p.colores.map((c) => join(PUBLICO, rutaVariante(p.recorte, c.hex, p3))));
const pendientes = prendas.filter((p) => antes[p.slug] !== huellas[p.slug] || archivos(p).some((a) => !existsSync(a)));
console.log(`${pendientes.length} de ${prendas.length} prendas por pintar`);

if (pendientes.length) {
  // el navegador necesita un origen para leer los píxeles de las fotos
  const tipos = { '.webp': 'image/webp', '.png': 'image/png' };
  const servidor = createServer((q, r) => {
    const ruta = join(PUBLICO, decodeURIComponent(new URL(q.url, 'http://x').pathname));
    if (q.url === '/') return r.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html>');
    if (!ruta.startsWith(PUBLICO) || !existsSync(ruta)) return r.writeHead(404).end();
    r.writeHead(200, { 'content-type': tipos[extname(ruta)] ?? 'application/octet-stream' }).end(readFileSync(ruta));
  }).listen(0, '127.0.0.1');
  await new Promise((ok) => servidor.once('listening', ok));
  const codigo = await empaquetar(`import { colorearPrenda } from './utils/colorear'; import { usaP3 } from './utils/p3'; Object.assign(window, { colorearPrenda, usaP3 });`, 'iife');
  const lista = [];
  try {
    for (const p3 of [false, true]) {
      const navegador = await chromium.launch({ args: [`--force-color-profile=${p3 ? 'display-p3-d65' : 'srgb'}`] });
      const cola = [...pendientes];
      await Promise.all(
        Array.from({ length: 4 }, async () => {
          while (cola.length) {
            const p = cola.shift();
            const pagina = await navegador.newPage();
            await pagina.goto(`http://127.0.0.1:${servidor.address().port}/`);
            await pagina.addScriptTag({ content: codigo });
            if ((await pagina.evaluate(() => window.usaP3())) !== p3) throw new Error('El navegador no quedó en la gama pedida');
            for (const c of p.colores) {
              const b64 = await pagina.evaluate(
                async ([src, hex, capas]) => {
                  const url = await window.colorearPrenda(src, hex, capas);
                  if (!url.startsWith('blob:')) throw new Error('No se pudo pintar ' + src + ' ' + hex);
                  const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
                  URL.revokeObjectURL(url);
                  let s = '';
                  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
                  return btoa(s);
                },
                [p.recorte, c.hex, p.capas ?? []],
              );
              const png = join(temporal, `${lista.length}.png`);
              const avif = join(PUBLICO, rutaVariante(p.recorte, c.hex, p3));
              lista.push([png, avif]);
              writeFileSync(png, Buffer.from(b64, 'base64'));
              mkdirSync(dirname(avif), { recursive: true });
            }
            await pagina.close();
          }
        }),
      );
      await navegador.close();
    }
  } finally {
    servidor.close();
  }
  writeFileSync(join(temporal, 'lista.json'), JSON.stringify(lista));
  const py = spawnSync('python', [join(RAIZ, 'scripts/generar_variantes_avif.py'), join(temporal, 'lista.json')], { stdio: 'inherit' });
  if (py.status) throw new Error('No se pudieron guardar los AVIF');
}
// fuera lo que ya no corresponde a ningún color
const vigentes = new Set(prendas.flatMap(archivos).map((a) => resolve(a)));
if (existsSync(DESTINO))
  for (const f of readdirSync(DESTINO, { recursive: true })) if (f.endsWith('.avif') && !vigentes.has(resolve(DESTINO, f))) rmSync(join(DESTINO, f));
mkdirSync(DESTINO, { recursive: true });
writeFileSync(registro, JSON.stringify(huellas, null, 1) + '\n');
rmSync(temporal, { recursive: true, force: true });
