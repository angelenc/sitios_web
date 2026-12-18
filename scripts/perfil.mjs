// Mide el rendimiento: fotogramas lentos y tareas largas del hilo principal en cada fase de uso.
// Uso: PUERTO=4201 CPU=4 node scripts/perfil.mjs   (CPU = factor de ralentización para imitar un equipo modesto)
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(pathToFileURL(process.cwd() + '/package.json'));
const { chromium } = require('playwright');
const puerto = process.env.PUERTO ?? '4201';
const cpu = Number(process.env.CPU ?? 4);
const url = (r) => `http://localhost:${puerto}${r}`;

const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
let bytes = 0, imagenes = 0;
page.on('response', async (r) => { const t = r.request().resourceType(); if (t === 'image') imagenes++; const l = Number(r.headers()['content-length'] ?? 0); bytes += l; });
await page.addInitScript(() => {
  window.__p = { fases: {}, fase: 'inicio', ult: 0 };
  const f = (t) => { const p = window.__p; if (p.ult) { const d = t - p.ult; const x = (p.fases[p.fase] ??= { cuadros: 0, lentos: 0, peor: 0, tareas: 0, tareasMs: 0, tareaMax: 0 }); x.cuadros++; if (d > 50) x.lentos++; if (d > x.peor) x.peor = d; } p.ult = t; requestAnimationFrame(f); };
  requestAnimationFrame(f);
  new PerformanceObserver((l) => { for (const e of l.getEntries()) { const x = (window.__p.fases[window.__p.fase] ??= { cuadros: 0, lentos: 0, peor: 0, tareas: 0, tareasMs: 0, tareaMax: 0 }); x.tareas++; x.tareasMs += e.duration; if (e.duration > x.tareaMax) x.tareaMax = e.duration; } }).observe({ entryTypes: ['longtask'] });
});
const acumulado = {};
const volcar = async () => Object.assign(acumulado, await page.evaluate(() => window.__p.fases));
const fase = (n) => page.evaluate((n) => { window.__p.fase = n; }, n);

await page.goto(url('/'));
await fase('bienvenida (animación inicial)');
await page.waitForTimeout(3500);
await fase('bienvenida (mover el ratón)');
for (let i = 0; i < 80; i++) { await page.mouse.move(100 + i * 12, 150 + Math.sin(i / 5) * 120); await page.waitForTimeout(16); }
await fase('entrar al catálogo (cortinas)');
await page.getByRole('button', { name: 'Entrar al catálogo' }).click();
await page.waitForTimeout(2500);
await fase('catálogo (reposo)');
await page.waitForTimeout(2000);
await fase('catálogo (desplazarse)');
for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, 140); await page.waitForTimeout(30); }
await fase('catálogo (pasar el ratón por tarjetas)');
await page.evaluate(() => window.scrollTo(0, 1200));
await page.waitForTimeout(500);
for (let i = 0; i < 60; i++) { await page.mouse.move(150 + (i % 10) * 100, 250 + Math.floor(i / 10) * 40); await page.waitForTimeout(16); }
await fase('catálogo (cambiar color de una tarjeta)');
const punto = page.locator('article.tarjeta .colores button').first();
await punto.scrollIntoViewIfNeeded();
await punto.click();
await page.waitForTimeout(2500);
await fase('abrir una prenda');
await volcar();
await page.evaluate(() => sessionStorage.setItem('uni-bienvenida', '1')); // omite la bienvenida al abrir la ficha
await page.goto(url('/producto/polo-trimen'));
await page.waitForTimeout(3000);
await fase('ficha (cambiar 4 colores)');
for (const c of ['Azul', 'Naranja', 'Verde', 'Amarillo']) { await page.locator('button.color', { hasText: c }).first().click(); await page.waitForTimeout(1500); }
await fase('fin');
await volcar();
const r = acumulado;
const mem = await cdp.send('Runtime.evaluate', { expression: 'performance.memory ? Math.round(performance.memory.usedJSHeapSize/1048576) : -1', returnByValue: true });
console.log(`CPU x${cpu} · imágenes ${imagenes} · transferido ~${(bytes / 1048576).toFixed(1)} MB · heap JS ${mem.result.value} MB`);
console.log('fase'.padEnd(42), 'cuadros', 'lentos(>50ms)', 'peor(ms)', 'tareas', 'tareas(ms)', 'mayor(ms)');
for (const [n, x] of Object.entries(r)) console.log(n.padEnd(42), String(x.cuadros).padStart(7), String(x.lentos).padStart(13), String(Math.round(x.peor)).padStart(8), String(x.tareas).padStart(6), String(Math.round(x.tareasMs)).padStart(10), String(Math.round(x.tareaMax)).padStart(9));
await b.close();
