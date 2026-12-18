// Capturas de evidencia: cada prenda en «Predeterminado» y en 3 colores (Azul, Rojo y Verde; si falta uno, Naranja o Amarillo).
// Uso: PUERTO=4201 node scripts/capturar-prendas.mjs <carpeta_salida> [slug ...]   (sin slugs: las 25 prendas)
// Deja <carpeta_salida>/<slug>__<color>.png (solo la escena de la prenda, 800x1000 de recorte a 2x).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const require = createRequire(pathToFileURL(process.cwd() + '/package.json'));
const { chromium } = require('playwright');

const [salida, ...pedidos] = process.argv.slice(2);
const puerto = process.env.PUERTO ?? '4201';
const polos = ['trimen', 'versa', 'clintec', 'subem', 'activ', 'just', 'mariner', 'uros', 'olimpia', 'comand', 'dualp', 'rectum', 'jobs', 'storm', 'ardey', 'payis', 'stuk'].map((c) => `polo-${c}`);
const todas = [...polos, 'filipina-baki', 'delantal-premon', 'mandil-service', 'mandil-simter', 'camisa-taurus', 'camisa-elegant', 'camisa-imperial', 'camisa-vermun'];
const slugs = pedidos.length ? pedidos : todas;
const PREFERIDOS = ['Azul', 'Rojo', 'Verde', 'Naranja', 'Amarillo'];
mkdirSync(salida, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 1100 }, deviceScaleFactor: 1 });
await page.addInitScript(() => sessionStorage.setItem('uni-bienvenida', '1'));
for (const slug of slugs) {
  await page.goto(`http://localhost:${puerto}/producto/${slug}`);
  const escena = page.locator('.escena').first();
  await escena.waitFor();
  await page.waitForTimeout(1500);
  await escena.screenshot({ path: `${salida}/${slug}__Predeterminado.png` });
  const botones = page.locator('button.color');
  const nombres = (await botones.allInnerTexts()).map((t) => t.trim());
  const elegidos = PREFERIDOS.filter((c) => nombres.some((n) => n.includes(c))).slice(0, 3);
  for (const color of elegidos) {
    await botones.filter({ hasText: color }).first().click();
    await page.waitForTimeout(1800);
    await escena.screenshot({ path: `${salida}/${slug}__${color}.png` });
  }
  console.log(slug, 'Predeterminado,', elegidos.join(', '));
}
await browser.close();
