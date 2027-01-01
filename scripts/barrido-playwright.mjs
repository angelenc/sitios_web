import { createRequire } from 'node:module';
const require = createRequire('C:/Users/jonat/OneDrive/Documentos/Pagina web - UNI +/catalogo-camisas/package.json');
const { chromium } = require('playwright');
const dir = './capturas/';
const slugs = (process.argv[2] || 'trimen,versa,clintec,subem,activ,just,mariner,uros,olimpia,comand,dualp,rectum,jobs,storm,ardey,payis,stuk').split(',');
const colores = ['Azul', 'Naranja', 'Amarillo', 'Verde', 'Rojo', 'Negro'];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
for (const s of slugs) {
  await page.goto('http://localhost:4201/producto/polo-' + s);
  const prenda = page.locator('.escena app-prenda-recortada');
  await prenda.waitFor();
  await page.waitForFunction(() => document.querySelector('.escena img.atras')?.getAttribute('src'));
  await page.addStyleTag({ content: '.cuerpo{animation:none!important} app-tercio-inferior{display:none!important}' });
  await page.waitForTimeout(1200);
  await prenda.screenshot({ path: dir + s + '_Original.png' });
  for (const c of colores) {
    await page.locator('button.color', { hasText: c }).click();
    await page.waitForFunction(() => {
      const a = document.querySelector('.escena img.atras');
      const f = document.querySelector('.escena img.frente');
      return a?.getAttribute('src')?.includes('/variantes/') && !f?.getAttribute('src') && a.complete;
    }, null, { timeout: 20000 });
    await page.waitForTimeout(120);
    await prenda.screenshot({ path: dir + s + '_' + c + '.png' });
  }
  process.stdout.write(s + ' ');
}
await browser.close();
