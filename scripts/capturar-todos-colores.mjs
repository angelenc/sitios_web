// Captura cada prenda en TODOS sus colores (Predeterminado incluido) para revisarla a ojo.
// Uso: PUERTO=4201 node scripts/capturar-todos-colores.mjs <carpeta_salida> [slug ...]   (sin slugs: las 28 prendas)
// Deja <carpeta_salida>/<slug>/<n>_<color>.png (solo la escena de la prenda).
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const require = createRequire(pathToFileURL(process.cwd() + '/package.json'));
const { chromium } = require('playwright');

const [salida, ...pedidos] = process.argv.slice(2);
const puerto = process.env.PUERTO ?? '4201';
const polos = ['trimen', 'versa', 'clintec', 'subem', 'activ', 'just', 'mariner', 'uros', 'olimpia', 'comand', 'dualp', 'rectum', 'jobs', 'storm', 'ardey', 'payis', 'stuk'].map((c) => `polo-${c}`);
const todas = [...polos, 'filipina-baki', 'delantal-premon', 'mandil-service', 'mandil-simter', 'camisa-taurus', 'camisa-elegant', 'camisa-imperial', 'camisa-vermun', 'gorra-moun', 'gorra-albein', 'gorra-gerou'];
const slugs = pedidos.length ? pedidos : todas;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 1100 }, deviceScaleFactor: 1 });
await page.addInitScript(() => sessionStorage.setItem('uni-bienvenida', '1'));
for (const slug of slugs) {
  mkdirSync(`${salida}/${slug}`, { recursive: true });
  await page.goto(`http://localhost:${puerto}/producto/${slug}`);
  const escena = page.locator('.escena').first();
  await escena.waitFor();
  await page.waitForTimeout(1200);
  const botones = page.locator('button.color');
  const total = await botones.count();
  for (let i = 0; i < total; i++) {
    const nombre = (await botones.nth(i).innerText()).trim();
    await botones.nth(i).click();
    await page.waitForTimeout(1800);
    await escena.screenshot({ path: `${salida}/${slug}/${String(i).padStart(2, '0')}_${nombre}.png` });
  }
  console.log(slug, total);
}
await browser.close();
