import { createRequire } from 'node:module';
const require = createRequire('C:/Users/jonat/OneDrive/Documentos/Pagina web - UNI +/catalogo-camisas/package.json');
const { chromium } = require('playwright');
const polos = ['trimen', 'versa', 'clintec', 'subem', 'activ', 'just', 'mariner', 'uros', 'olimpia', 'comand', 'dualp', 'rectum', 'jobs', 'storm', 'ardey', 'payis', 'stuk'].map((c) => `polo-${c}`);
const slugs = process.argv.length > 2 ? process.argv.slice(2) : [...polos, 'filipina-baki', 'delantal-premon', 'mandil-service', 'mandil-simter', 'camisa-taurus', 'camisa-elegant', 'camisa-imperial', 'camisa-vermun'];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
page.setDefaultTimeout(600000);
await page.addInitScript(() => sessionStorage.setItem('uni-bienvenida', '1'));
await page.goto('http://localhost:' + (process.env.PUERTO ?? '4201') + '/');
await page.waitForFunction(() => window.verificarColores);
const pix = await page.evaluate(async (s) => {
  const r = await window.verificarColores.verificarPixeles(s);
  return { filas: r.filas.length, fallas: r.fallas.map((f) => [f.camisa, f.zona, f.anterior, f.nuevo, f.mancha, f.nota]), resumen: r.resumen.map((x) => [x.camisa, x.zona, x.ok, x.pares, x.maxMancha, [...(x.notas ?? [])].slice(0, 2)]) };
}, slugs);
console.log('PIXELES filas', pix.filas, 'fallas', pix.fallas.length);
for (const r of pix.resumen) console.log(JSON.stringify(r));
for (const f of pix.fallas.slice(0, 40)) console.log('FALLA', JSON.stringify(f));
const aud = await page.evaluate(async (s) => {
  const r = await window.verificarColores.auditoriaCompleta(s);
  return { filas: r.filas.length, fallas: r.fallas.map((f) => [f.camisa, f.zona, f.nuevo, f.deltaE, f.manchas, f.nota]) };
}, slugs);
console.log('AUDITORIA filas', aud.filas, 'fallas', aud.fallas.length);
for (const f of aud.fallas.slice(0, 40)) console.log('FALLA', JSON.stringify(f));
await browser.close();
