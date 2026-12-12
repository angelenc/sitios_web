import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire('C:/Users/jonat/OneDrive/Documentos/Pagina web - UNI +/catalogo-camisas/package.json');
const { chromium } = require('playwright');
const out = './prueba-colores.json';
const slugs = ['trimen','versa','clintec','subem','activ','just','mariner','uros','olimpia','comand','dualp','rectum','jobs','storm','ardey','payis','stuk'];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
page.setDefaultTimeout(600000);
await page.goto('http://localhost:4201/');
await page.waitForFunction(() => window.verificarColores);
const pix = await page.evaluate(async () => {
  const r = await window.verificarColores.verificarPixeles();
  return { filas: r.filas.length, fallas: r.fallas, resumen: r.resumen.map((x) => [x.camisa.replace('Playera Polo ', ''), x.zona, x.ok, x.pares, x.maxMancha, x.notas]) };
});
process.stdout.write(`pixeles: ${pix.filas} filas, ${pix.fallas.length} fallas\n`);
const trans = [];
for (const s of slugs) {
  await page.goto('http://localhost:4201/producto/polo-' + s);
  await page.waitForFunction(() => window.verificarColores && document.querySelector('.escena img.atras')?.getAttribute('src'));
  await page.waitForTimeout(2500);
  let f;
  for (let intento = 0; intento < 3; intento++) {
    try { f = await page.evaluate(() => window.verificarColores.verificarTransiciones()); break; }
    catch (e) { await page.reload(); await page.waitForFunction(() => window.verificarColores && document.querySelector('.escena img.atras')?.getAttribute('src')); await page.waitForTimeout(2500); }
  }
  const ok = f.filter((x) => x.resultado === 'OK').length;
  trans.push([s, f.length, ok, f.filter((x) => x.resultado !== 'OK').map((x) => x.anterior + '→' + x.nuevo + ' ' + x.nota)]);
  process.stdout.write(`${s} ${ok}/${f.length}  `);
}
writeFileSync(out, JSON.stringify({ pix, trans }));
await browser.close();
