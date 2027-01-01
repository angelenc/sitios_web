import { expect, test, type Locator, type Page } from '@playwright/test';
import { SEPARACION, corriente } from '../src/app/components/bienvenida/fondo-hilos/corriente';
import { PRODUCTOS } from '../src/app/data/productos.data';
import type { Categoria } from '../src/app/models/producto.model';

const tarjeta = (page: Page, nombre: string): Locator =>
  page.locator('article.tarjeta').filter({ hasText: nombre });

// Las cifras salen de los datos: al agregar o quitar prendas cambian solas
const TOTAL = PRODUCTOS.length;
const cuantas = (c: Categoria) => PRODUCTOS.filter((p) => p.categoria === c).length;
const POLOS = cuantas('Polos');
const CAMISAS = cuantas('Camisas');
const ALIMENTICIO = cuantas('Equipo alimenticio');
const GORRAS = cuantas('Gorras');

const principal = (page: Page) => page.getByRole('navigation', { name: 'Principal' });

/** Agrega la prenda abierta al carrito, donde están los datos del cliente y «Cotizar». */
async function alCarrito(page: Page) {
  await page.getByRole('button', { name: 'Agregar al carrito' }).click();
  await expect(page).toHaveURL(/\/carrito$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Tu carrito' })).toBeVisible();
}

async function llenarCotizacion(page: Page, nombre: string) {
  await page.locator('.talla span', { hasText: /^40$/ }).click();
  await expect(page.getByRole('radio', { name: '40', exact: true })).toBeChecked();
  await alCarrito(page);
  await page.getByLabel('Nombre completo').fill(nombre);
  await page.getByLabel('Correo').fill('maryjojosil@gmail.com');
  await page.getByLabel('Dirección de envío').fill('Calle Falsa 123, Col. Centro');
}

/** Entra al panel del equipo. Las credenciales deben ser las del backend de pruebas (ADMIN_USUARIO y ADMIN_CLAVE). */
async function entrarAlEquipo(page: Page) {
  await page.goto('/equipo');
  await page.getByLabel('Usuario').fill(process.env.ADMIN_USUARIO ?? 'equipo');
  await page.getByLabel('Clave').fill(process.env.ADMIN_CLAVE ?? 'clave-de-prueba');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible();
}

// La bienvenida tapa la portada: las pruebas parten ya dentro del catálogo
test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem('uni-bienvenida', '1')));

test.describe('Catálogo', () => {
  test(`muestra las ${TOTAL} prendas (${POLOS} polos, ${CAMISAS} camisas Oxford, ${ALIMENTICIO} de equipo alimenticio y ${GORRAS} gorras) con el color inicial`, async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Vestir bien a tu equipo');
    await expect(page.locator('article.tarjeta')).toHaveCount(TOTAL);
    await expect(page.locator('.cabecera-resultados .conteo')).toHaveText(`${TOTAL} prendas`);
    const foto = tarjeta(page, 'Playera Polo Trimen').getByRole('img', { name: 'Playera Polo Trimen' });
    // la foto se carga al acercarse
    await tarjeta(page, 'Playera Polo Trimen').scrollIntoViewIfNeeded();
    await expect(foto).toBeVisible();
    await expect(foto).toHaveAttribute('src', '/polos-recorte/trimen.webp');
  });

  test('los colores del catálogo cambian la prenda de su tarjeta', async ({ page }) => {
    await page.goto('/');
    const card = tarjeta(page, 'Playera Polo Versa');
    const foto = card.getByRole('img', { name: 'Playera Polo Versa' });
    const otherCard = tarjeta(page, 'Playera Polo Activ');
    const otraFoto = otherCard.getByRole('img', { name: 'Playera Polo Activ' });
    await expect(foto).toHaveAttribute('src', '/polos-recorte/versa.webp');

    let previa = await foto.getAttribute('src');
    // Versa no se ofrece en azul
    for (const color of ['Naranja', 'Amarillo', 'Verde', 'Rojo', 'Negro']) {
      const opcion = card.getByRole('button', { name: color, exact: true });
      await opcion.click();
      await expect(opcion).toHaveAttribute('aria-pressed', 'true');
      await expect(card.locator('.colores button[aria-pressed="true"]')).toHaveCount(1);
      await expect(foto).toHaveAttribute('src', /^\/variantes\/.+\.avif$/);
      // La variante nueva entra con un fundido: se espera a que reemplace a la anterior
      await expect.poll(() => foto.getAttribute('src')).not.toBe(previa);
      previa = await foto.getAttribute('src');
    }

    await expect(otraFoto).toHaveAttribute('src', '/polos-recorte/activ.webp');
    await card.getByRole('button', { name: 'Negro', exact: true }).click();
    await expect(foto).toHaveAttribute('src', '/polos-recorte/versa.webp');
    await expect(card.getByRole('button', { name: 'Negro', exact: true })).toHaveAttribute('aria-pressed', 'false');
  });

  test('búsqueda "camisa polo" muestra todas las playeras', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('searchbox').fill('camisa polo');
    await expect(page.locator('article.tarjeta')).toHaveCount(POLOS);
    await expect(page.getByText(`${POLOS} prendas`)).toBeVisible();
  });

  test('búsqueda por tela encuentra solo las dry fit', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('searchbox').fill('dry fit');
    await expect(page.locator('article.tarjeta')).toHaveCount(2);
    await expect(tarjeta(page, 'Playera Polo Trimen')).toBeVisible();
    await expect(tarjeta(page, 'Playera Polo Versa')).toBeVisible();
  });

  test('búsqueda sin resultados ofrece limpiar y restaura el catálogo', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('searchbox').fill('zapatos');
    await expect(page.getByText('No encontramos prendas')).toBeVisible();
    await page.getByRole('button', { name: 'Limpiar búsqueda' }).click();
    await expect(page.locator('article.tarjeta')).toHaveCount(TOTAL);
    await expect(page.getByRole('searchbox')).toHaveValue('');
  });

  test('filtro por categoría marca el chip activo', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Polos', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Polos', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('article.tarjeta')).toHaveCount(POLOS);
  });

  test(`las ${TOTAL - GORRAS} prendas con talla muestran las de hombre y de mujer del catálogo impreso`, async ({ page }) => {
    await page.goto('/');
    const guias = page.locator('article.tarjeta app-guia-tallas');
    await expect(guias).toHaveCount(TOTAL - GORRAS);
    for (const texto of await guias.allTextContents()) {
      expect(texto.replace(/\s+/g, ' ')).toMatch(/hombre ?desde la 28 hasta la 48.*mujer ?desde XCH hasta XXXG/);
    }
  });

  test('la Polo Storm se puede cotizar en talla de mujer', async ({ page }) => {
    let enviado: { talla?: string } = {};
    await page.route('**/api/pedidos', async (route) => {
      enviado = route.request().postDataJSON();
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ id: 1, tipo: 'cotizacion', producto: 'Playera Polo Storm', talla: 'XXG', cantidad: 1, total: null, fecha: new Date().toISOString(), lineas: [{ color: 'Original', cantidad: 1 }], correoEnviado: true }),
      });
    });
    await page.goto('/producto/polo-storm');
    await page.getByRole('radiogroup', { name: 'Talla de mujer' }).getByText('XXG', { exact: true }).click();
    await alCarrito(page);
    await page.getByLabel('Nombre completo').fill('Cliente Tallas');
    await page.getByLabel('Correo').fill('tallas@correo.example');
    await page.getByLabel('Dirección').fill('Calle Uno 123, Centro');
    await page.getByRole('button', { name: 'Cotizar', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Acepto y cotizar' }).click();
    await expect(page.getByRole('status')).toContainText('talla XXG');
    expect(enviado.talla).toBe('XXG');
  });

  test('la tarjeta lleva al detalle y muestra los colores disponibles', async ({ page }) => {
    await page.goto('/');
    const card = tarjeta(page, 'Playera Polo Trimen');
    await card.locator('a.vista').click();
    await expect(page).toHaveURL(/\/producto\/polo-trimen$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Playera Polo Trimen' })).toBeVisible();
    await expect(page.locator('.colores').getByText('Azul', { exact: true })).toBeVisible(); // Trimen no se ofrece en rojo
  });

  test('la navegación principal cambia de página', async ({ page }) => {
    await page.goto('/');
    await principal(page).getByRole('link', { name: 'Clientes' }).click();
    await expect(page).toHaveURL(/\/clientes$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Clientes' })).toBeVisible();
    await principal(page).getByRole('link', { name: 'Catálogo' }).click();
    await expect(page).toHaveURL(/\/$/);
  });
});

test.describe('Vitrina de las tarjetas', () => {
  test('la prenda queda centrada en el arco', async ({ page }) => {
    await page.goto('/');
    const card = tarjeta(page, 'Playera Polo Ardey');
    await card.scrollIntoViewIfNeeded();
    await expect(card.locator('img.atras')).toHaveAttribute('src', /ardey/);
    const centro = (selector: string) => card.locator(selector).evaluate((el) => el.getBoundingClientRect().x + el.getBoundingClientRect().width / 2);
    await expect.poll(async () => Math.abs((await centro('img.atras')) - (await centro('.nicho')))).toBeLessThanOrEqual(1);
  });

  test('el fondo sin color propio es celeste y el color elegido manda', async ({ page }) => {
    await page.goto('/');
    const tono = (nombre: string) => tarjeta(page, nombre).locator('a.vista');
    // blanco, negro y gris de fábrica
    for (const nombre of ['Camisa Taurus', 'Filipina Chef Baki', 'Playera Polo Jobs']) {
      await expect(tono(nombre)).toHaveAttribute('style', /--tono: #7fd3f0/);
    }
    await expect(tono('Playera Polo Ardey')).toHaveAttribute('style', /--tono: #cc091b/);
    const rojo = tarjeta(page, 'Playera Polo Versa').getByRole('button', { name: 'Rojo', exact: true });
    await rojo.click();
    const hex = await rojo.locator('.punto').evaluate((el) => el.style.getPropertyValue('--muestra'));
    await expect(tono('Playera Polo Versa')).toHaveAttribute('style', new RegExp(`--tono: ${hex}`));
    // el negro elegido no tiñe: también celeste
    await tarjeta(page, 'Playera Polo Versa').getByRole('button', { name: 'Negro', exact: true }).click();
    await expect(tono('Playera Polo Versa')).toHaveAttribute('style', /--tono: #7fd3f0/);
  });

  test('cambiar de color no reinicia la levitación y la prenda queda pintada', async ({ page }) => {
    await page.goto('/');
    const card = tarjeta(page, 'Playera Polo Versa');
    await card.scrollIntoViewIfNeeded();
    const flota = card.locator('.shirt-float');
    await expect.poll(() => flota.evaluate((el) => el.getAnimations()[0]?.playState)).toBe('running');
    const elemento = await flota.elementHandle();
    const antes = await flota.evaluate((el) => Number(el.getAnimations()[0].currentTime));
    await card.getByRole('button', { name: 'Rojo', exact: true }).click();
    await expect(card.locator('img.atras')).toHaveAttribute('src', /^\/variantes\/.+\.avif$/);
    expect(await flota.evaluate((el, previo) => el === previo, elemento)).toBe(true);
    expect(Number(await flota.evaluate((el) => el.getAnimations()[0].currentTime))).toBeGreaterThan(antes);
  });

  test('la luz sigue al cursor sin pasar de 35 px y vuelve al centro', async ({ page, isMobile }) => {
    test.skip(isMobile, 'el seguimiento es solo con ratón');
    await page.goto('/');
    const vista = tarjeta(page, 'Playera Polo Ardey').locator('a.vista');
    await vista.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const desvio = () =>
      vista.locator('.luz-foco').evaluate((el) => {
        const m = new DOMMatrix(getComputedStyle(el).transform);
        return Math.max(Math.abs(m.m41), Math.abs(m.m42));
      });
    // lejos de la esquina redondeada, que queda fuera del enlace; hover espera a que la tarjeta deje de moverse
    await vista.hover({ position: { x: 30, y: 30 } });
    await expect.poll(desvio).toBeGreaterThan(20);
    expect(await desvio()).toBeLessThanOrEqual(35);
    await page.mouse.move(0, 0);
    await expect.poll(desvio).toBe(0);
  });

  test('con «reducir movimiento» la prenda y su sombra no se animan', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const card = tarjeta(page, 'Playera Polo Ardey');
    await card.scrollIntoViewIfNeeded();
    await expect(card.locator('a.vista')).toHaveClass(/viva/);
    for (const parte of ['.shirt-float', '.shirt-shadow']) {
      expect(await card.locator(parte).evaluate((el) => el.getAnimations().length)).toBe(0);
    }
  });
});

test.describe('Preguntas y garantías', () => {
  test('una pregunta se abre con clic y con teclado y muestra su respuesta', async ({ page }) => {
    await page.goto('/');
    const pregunta = page.locator('#preguntas summary').filter({ hasText: '¿El bordado tiene costo extra?' });
    const respuesta = page.getByText('No. Cada prenda incluye un bordado.');
    await expect(respuesta).toBeHidden();
    await pregunta.click();
    await expect(respuesta).toBeVisible();
    await pregunta.press('Enter');
    await expect(respuesta).toBeHidden();
    await pregunta.press('Space');
    await expect(respuesta).toBeVisible();
  });

  test('cada garantía del hero lleva su palomita', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.garantias app-palomita')).toHaveCount(3);
  });
});

test.describe('Detalle y cotización', () => {
  test('no cotiza sin datos y muestra los errores', async ({ page }) => {
    await page.goto('/producto/polo-clintec');
    await expect(page.getByLabel('Nombre completo')).toHaveCount(0);
    await alCarrito(page);
    await page.getByRole('button', { name: 'Cotizar' }).click();
    await expect(page.getByText('Elige la talla de esta prenda.')).toBeVisible();
    await expect(page.getByText('Escribe tu nombre (mínimo 3 letras).')).toBeVisible();
    await expect(page.getByText('Escribe un correo válido.')).toBeVisible();
    await expect(page.getByRole('dialog')).toBeHidden();
  });

  test('el detalle no muestra la foto original con fondo', async ({ page }) => {
    await page.goto('/producto/polo-activ');
    await expect(page.getByRole('img', { name: /Foto original del catálogo/ })).toHaveCount(0);
    await expect(page.getByRole('img', { name: 'Playera Polo Activ' })).toBeVisible();
  });

  test('muestra el aviso antes de enviar y permite revisar', async ({ page }) => {
    await page.goto('/producto/polo-olimpia');
    await llenarCotizacion(page, 'Prueba Aviso');
    await page.getByRole('button', { name: 'Cotizar' }).click();
    const aviso = page.getByRole('dialog');
    await expect(aviso).toBeVisible();
    await expect(aviso.getByRole('heading', { name: 'Antes de cotizar' })).toBeVisible();
    await aviso.getByRole('button', { name: 'Revisar' }).click();
    await expect(aviso).toBeHidden();
    await expect(page.getByText('Listo,')).toHaveCount(0);
  });

  test('cotización completa: confirma, envía copia y agrega al cliente', async ({ page }) => {
    await page.goto('/producto/polo-trimen');
    await llenarCotizacion(page, 'Cliente Flujo Completo');
    await page.getByRole('button', { name: 'Cotizar' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Acepto y cotizar' }).click();

    await expect(page.getByRole('status')).toContainText('Tu solicitud está en camino', { timeout: 15_000 });
    await expect(page.getByRole('status')).toContainText(/COT-\d{4}/);
    await expect(page.getByText(/Enviamos el correo a jonathansilvafajardo@gmail\.com \(correo de prueba\)/)).toBeVisible();

    await entrarAlEquipo(page);
    const cliente = page.locator('article.cliente').filter({ hasText: 'Cliente Flujo Completo' });
    await expect(cliente).toBeVisible();
    await expect(cliente).toContainText(/[1-9]\d* cotizaci/);
  });

  test('producto inexistente muestra mensaje de regreso', async ({ page }) => {
    await page.goto('/producto/no-existe');
    await expect(page.getByText('No encontramos esa prenda.')).toBeVisible();
    await page.getByRole('link', { name: 'Volver al catálogo' }).click();
    await expect(page.locator('article.tarjeta')).toHaveCount(TOTAL);
  });
});

test.describe('Panel del equipo (/equipo)', () => {
  test('lista los clientes de prueba', async ({ page }) => {
    await entrarAlEquipo(page);
    await expect(page.getByRole('heading', { name: 'Ana Torres' })).toBeVisible();
  });

  test('el registro manual valida y luego guarda', async ({ page }) => {
    await entrarAlEquipo(page);
    await page.getByRole('button', { name: 'Guardar cliente' }).click();
    await expect(page.getByText('Escribe tu nombre (mínimo 3 letras).')).toBeVisible();

    await page.getByLabel('Nombre completo').fill('Marta Ruiz');
    await page.getByLabel('Correo').fill(`marta${Date.now()}@correo.example`);
    await page.locator('textarea').fill('Av. Juárez 500, Monterrey');
    await page.getByRole('button', { name: 'Guardar cliente' }).click();

    await expect(page.getByRole('status')).toContainText('Cliente guardado: Marta Ruiz.');
    await expect(page.getByRole('heading', { name: 'Marta Ruiz' }).first()).toBeVisible();
    await expect(page.getByLabel('Nombre completo')).toHaveValue('');
  });

  test('el buscador filtra por nombre', async ({ page }) => {
    await entrarAlEquipo(page);
    await page.getByRole('searchbox').fill('luis');
    await expect(page.getByText('1 cliente', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Luis Medina' })).toBeVisible();
  });

  test('cerrar sesión oculta los clientes y borra el acceso guardado', async ({ page }) => {
    await entrarAlEquipo(page);
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page.getByRole('heading', { name: 'Acceso del equipo' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ana Torres' })).toBeHidden();
    expect(await page.evaluate(() => sessionStorage.getItem('uni-equipo'))).toBeNull();
  });

  test('el panel público Clientes no muestra datos sin el código del correo', async ({ page }) => {
    await page.goto('/clientes');
    await expect(page.getByRole('heading', { name: 'Tu correo' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ana Torres' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Acceso del equipo' })).toHaveCount(0);
    await page.getByLabel('Correo con el que cotizaste').fill('nadie@correo.example');
    await page.getByRole('button', { name: 'Enviarme el código' }).click();
    await expect(page.getByRole('heading', { name: 'Escribe tu código' })).toBeVisible();
    await page.getByLabel('Código').fill('000000');
    await page.getByRole('button', { name: 'Ver mis cotizaciones' }).click();
    await expect(page.getByRole('alert')).toContainText('Código incorrecto o vencido');
  });
});

test.describe('Equipo alimenticio', () => {
  test(`el filtro muestra solo las ${ALIMENTICIO} prendas y ninguna es un polo`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Equipo alimenticio', exact: true }).click();
    await expect(page.locator('article.tarjeta')).toHaveCount(ALIMENTICIO);
    await expect(page.getByRole('heading', { level: 2, name: 'Equipo alimenticio' })).toBeVisible();
    for (const nombre of ['Filipina Chef Baki', 'Delantal Premon', 'Mandil Completo Service', 'Mandil Completo Simter']) {
      await expect(tarjeta(page, nombre)).toBeVisible();
    }
  });

  test('la búsqueda "mandil" encuentra los 2 mandiles y "camisa polo" no los incluye', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('searchbox').fill('mandil');
    await expect(page.locator('article.tarjeta')).toHaveCount(2);
    await page.getByRole('searchbox').fill('camisa polo');
    await expect(page.locator('article.tarjeta')).toHaveCount(POLOS);
  });

  test('el detalle de la filipina muestra su recorte, los colores sin el de fábrica y ambas tablas de tallas', async ({ page }) => {
    await page.goto('/producto/filipina-baki');
    await expect(page.getByRole('heading', { level: 1, name: 'Filipina Chef Baki' })).toBeVisible();
    await expect(page.locator('.escena img.atras')).toHaveAttribute('src', /.+/);
    await expect(page.locator('button.color', { hasText: 'Negro' })).toHaveCount(0); // ya es negra: es «Predeterminado»
    await expect(page.locator('button.color', { hasText: 'Rojo' })).toHaveCount(1);
    await expect(page.getByRole('radiogroup', { name: 'Talla de hombre' })).toBeVisible();
    await expect(page.getByRole('radiogroup', { name: 'Talla de mujer' })).toBeVisible();
  });
});

test.describe('Gorras', () => {
  test(`el filtro muestra solo las ${GORRAS} gorras, con su sección y sin polos`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Gorras', exact: true }).click();
    await expect(page.locator('article.tarjeta')).toHaveCount(GORRAS);
    await expect(page.getByRole('heading', { level: 2, name: 'Gorras' })).toBeVisible();
    for (const nombre of ['Gorra Moun', 'Gorra Albein', 'Gorra Gerou']) {
      await expect(tarjeta(page, nombre)).toBeVisible();
    }
  });

  test(`la búsqueda "gorra" encuentra las ${GORRAS} y "camisa polo" sigue dando solo los ${POLOS} polos`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('searchbox').fill('gorra');
    await expect(page.locator('article.tarjeta')).toHaveCount(GORRAS);
    await page.getByRole('searchbox').fill('camisa polo');
    await expect(page.locator('article.tarjeta')).toHaveCount(POLOS);
  });

  test('las gorras no piden talla, ni en la ficha ni en el carrito', async ({ page }) => {
    await page.goto('/producto/gorra-moun');
    await expect(page.getByRole('heading', { level: 1, name: 'Gorra Moun' })).toBeVisible();
    await expect(page.getByRole('radiogroup')).toHaveCount(0);
    await page.getByRole('button', { name: 'Agregar al carrito' }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Gorra Moun' })).toBeVisible();
    await expect(page.getByRole('combobox')).toHaveCount(0);
    await page.getByRole('button', { name: 'Cotizar', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Faltan datos para cotizar: nombre' })).toBeVisible();
  });

  test('el detalle de Gerou muestra su recorte, sin el negro de fábrica entre los colores', async ({ page }) => {
    await page.goto('/producto/gorra-gerou');
    await expect(page.getByRole('heading', { level: 1, name: 'Gorra Gerou' })).toBeVisible();
    await expect(page.locator('.escena img.atras')).toHaveAttribute('src', /.+/);
    await expect(page.locator('button.color', { hasText: 'Negro' })).toHaveCount(0);
    await expect(page.locator('button.color', { hasText: 'Rojo' })).toHaveCount(1);
  });
});

test.describe('Camisas Oxford', () => {
  test(`el filtro muestra solo las ${CAMISAS} camisas, con su sección y sin polos`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Camisas', exact: true }).click();
    await expect(page.locator('article.tarjeta')).toHaveCount(CAMISAS);
    await expect(page.getByRole('heading', { level: 2, name: 'Camisas Oxford' })).toBeVisible();
    for (const nombre of ['Camisa Taurus', 'Camisa Elegant', 'Camisa Imperial', 'Camisa Vermun']) {
      await expect(tarjeta(page, nombre)).toBeVisible();
    }
  });

  test(`la búsqueda "oxford" encuentra las ${CAMISAS} camisas y "camisa polo" sigue dando solo los ${POLOS} polos`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('searchbox').fill('oxford');
    await expect(page.locator('article.tarjeta')).toHaveCount(CAMISAS);
    await page.getByRole('searchbox').fill('camisa polo');
    await expect(page.locator('article.tarjeta')).toHaveCount(POLOS);
  });

  test('el detalle de Imperial muestra su recorte, los colores sin el negro de fábrica y ambas tablas de tallas', async ({ page }) => {
    await page.goto('/producto/camisa-imperial');
    await expect(page.getByRole('heading', { level: 1, name: 'Camisa Imperial' })).toBeVisible();
    await expect(page.locator('.escena img.atras')).toHaveAttribute('src', /.+/);
    await expect(page.locator('button.color', { hasText: 'Negro' })).toHaveCount(0);
    await expect(page.locator('button.color', { hasText: 'Rojo' })).toHaveCount(1);
    await expect(page.getByRole('radiogroup', { name: 'Talla de hombre' })).toBeVisible();
    await expect(page.getByRole('radiogroup', { name: 'Talla de mujer' })).toBeVisible();
  });
});

test.describe('Piezas por color', () => {
  const mas = (page: Page, color: string) => page.getByRole('button', { name: `Agregar una pieza ${color}`, exact: true });

  test('el contador muestra "10 naranjas de 32" y pide asignar todas las piezas antes de cotizar', async ({ page }) => {
    await page.goto('/producto/polo-trimen');
    await page.getByRole('spinbutton', { name: 'Total de piezas' }).fill('32');
    // Con un solo color, todas las piezas son de ese color
    await expect(page.getByText('32 predeterminadas de 32')).toBeVisible();
    for (let i = 0; i < 10; i++) await mas(page, 'naranja').click();
    await expect(page.getByText('10 naranjas de 32')).toBeVisible();
    await expect(page.getByText('22 predeterminadas de 32')).toBeVisible();
    await expect(page.getByText('Todas asignadas: 32 de 32')).toBeVisible();

    // Quitar piezas deja piezas por asignar y bloquea la cotización
    await page.getByRole('button', { name: 'Quitar una pieza naranja', exact: true }).click();
    await page.getByRole('button', { name: 'Quitar una pieza naranja', exact: true }).click();
    await expect(page.getByText('8 naranjas de 32')).toBeVisible();
    await expect(page.getByText('Asignadas 30 de 32 · faltan 2 por asignar')).toBeVisible();
    await page.getByRole('button', { name: 'Agregar al carrito' }).click();
    await expect(page.getByText('Reparte las 32 piezas entre los colores: faltan 2 por asignar.')).toBeVisible();
    await expect(page).toHaveURL(/polo-trimen$/);
  });

  test('con un solo color, el color elegido arriba se lleva todas las piezas', async ({ page }) => {
    await page.goto('/producto/polo-trimen');
    await page.getByRole('spinbutton', { name: 'Total de piezas' }).fill('12');
    await page.getByRole('button', { name: 'Verde', exact: true }).first().click();
    await expect(page.getByText('12 verdes de 12')).toBeVisible();
    await expect(page.getByText('0 predeterminadas de 12')).toBeVisible();
  });

  test('la solicitud se envía con una línea por color', async ({ page }) => {
    let enviado: unknown;
    await page.route('**/api/pedidos', async (route) => {
      enviado = route.request().postDataJSON();
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          id: 7, producto: 'Playera Polo Trimen', talla: '40', cantidad: 5, total: null, fecha: new Date().toISOString(),
          lineas: [{ color: 'Azul', cantidad: 2 }, { color: 'Naranja', cantidad: 3 }],
        }),
      });
    });
    await page.goto('/producto/polo-trimen');
    await page.getByRole('spinbutton', { name: 'Total de piezas' }).fill('5');
    for (let i = 0; i < 2; i++) await mas(page, 'azul').click();
    for (let i = 0; i < 3; i++) await mas(page, 'naranja').click();
    await expect(page.getByText('3 naranjas de 5')).toBeVisible();
    await llenarCotizacion(page, 'Cliente Varios Colores');
    await page.getByRole('button', { name: 'Cotizar', exact: true }).click();
    await expect(page.getByRole('dialog')).toContainText('2 azules, 3 naranjas');
    await page.getByRole('dialog').getByRole('button', { name: 'Acepto y cotizar' }).click();
    await expect(page.getByRole('status')).toContainText('COT-0007');
    await expect(page.getByRole('status')).toContainText('2 azules, 3 naranjas');
    expect(enviado).toMatchObject({
      producto: 'polo-trimen',
      talla: '40',
      lineas: [{ color: 'Azul', cantidad: 2 }, { color: 'Naranja', cantidad: 3 }],
    });
  });
});

test.describe('Validación de nombre, correo y dirección', () => {
  const campos = (page: Page) => ({
    nombre: page.getByLabel('Nombre completo'),
    correo: page.getByLabel('Correo'),
    direccion: page.getByLabel('Dirección de envío'),
  });

  test('el nombre solo admite letras con acentos y espacios, hasta 200', async ({ page }) => {
    await page.goto('/producto/polo-trimen');
    await page.locator('.talla span', { hasText: /^40$/ }).click();
    await alCarrito(page);
    const { nombre } = campos(page);
    await nombre.pressSequentially('Ana123 <>→José_Ñu!?');
    await expect(nombre).toHaveValue('Ana JoséÑu');
    await expect(nombre).toHaveAttribute('maxlength', '200');
    await expect(page.getByText('10/200')).toBeVisible();
    await nombre.fill('a'.repeat(250));
    await expect((await nombre.inputValue()).length).toBe(200);
  });

  test('el correo acepta punto, arroba, comillas y flechas, hasta 100, y rechaza otros símbolos', async ({ page }) => {
    await page.goto('/producto/polo-trimen');
    await page.locator('.talla span', { hasText: /^40$/ }).click();
    await alCarrito(page);
    const { correo } = campos(page);
    await correo.pressSequentially('"Ana Pérez" <ana.perez@correo.example>');
    // Las comillas, las flechas, el punto y la arroba se conservan
    await expect(correo).toHaveValue('"Ana Pérez" <ana.perez@correo.example>');
    await correo.fill('');
    await correo.pressSequentially('ana#$%&*()=/@correo.example');
    await expect(correo).toHaveValue('ana@correo.example');
    await expect(correo).toHaveAttribute('maxlength', '100');
  });

  test('la dirección admite hasta 500 caracteres', async ({ page }) => {
    await page.goto('/producto/polo-trimen');
    await page.locator('.talla span', { hasText: /^40$/ }).click();
    await alCarrito(page);
    const { direccion } = campos(page);
    await expect(direccion).toHaveAttribute('maxlength', '500');
    await direccion.fill('x'.repeat(600));
    expect((await direccion.inputValue()).length).toBe(500);
    await expect(page.getByText('500/500')).toBeVisible();
  });

  test('un correo con nombre y flechas se envía solo como dirección', async ({ page }) => {
    let enviado: { cliente?: { nombre: string; correo: string; direccion: string } } = {};
    await page.route('**/api/pedidos', async (route) => {
      enviado = route.request().postDataJSON();
      await route.fulfill({
        status: 201, contentType: 'application/json',
        body: JSON.stringify({ id: 3, tipo: 'cotizacion', producto: 'Playera Polo Trimen', talla: '40', cantidad: 1, total: null, fecha: new Date().toISOString(), lineas: [{ color: 'Original', cantidad: 1 }] }),
      });
    });
    await page.goto('/producto/polo-trimen');
    await page.locator('.talla span', { hasText: /^40$/ }).click();
    await alCarrito(page);
    await campos(page).nombre.fill('  Ana   María  ');
    await campos(page).correo.fill('"Ana" <ana@correo.example>');
    await campos(page).direccion.fill('  Calle Falsa 123, Col. Centro  ');
    await page.getByRole('button', { name: 'Cotizar', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Acepto y cotizar' }).click();
    await expect(page.getByRole('status')).toContainText('COT-0003');
    await expect(page.getByRole('status')).toContainText('jonathansilvafajardo@gmail.com');
    await expect(page.getByRole('dialog', { name: 'Tu cotización ha sido exitosa' })).toContainText('COT-0003');
    await page.getByRole('button', { name: 'Entendido' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.getByRole('status')).toBeInViewport();
    expect(enviado.cliente).toEqual({ nombre: 'Ana María', correo: 'ana@correo.example', direccion: 'Calle Falsa 123, Col. Centro' });
  });

  test('un correo mal escrito muestra el error', async ({ page }) => {
    await page.goto('/producto/polo-trimen');
    await page.locator('.talla span', { hasText: /^40$/ }).click();
    await alCarrito(page);
    await campos(page).nombre.fill('Ana Pérez');
    await campos(page).correo.fill('ana@correo');
    await campos(page).direccion.fill('Calle Falsa 123, Col. Centro');
    await page.getByRole('button', { name: 'Cotizar', exact: true }).click();
    await expect(page.getByText('Escribe un correo válido.')).toBeVisible();
    await expect(page.getByRole('dialog')).toBeHidden();
  });
});

test('en la ficha cada lado se desliza por separado según dónde esté el cursor', async ({ page, isMobile }) => {
  test.skip(isMobile, 'en el celular es una sola columna');
  await page.goto('/producto/polo-trimen');
  await page.waitForLoadState('networkidle'); // un giro de rueda antes de que cargue la ficha se pierde
  const lados = () => page.evaluate(() => ['.galeria', '.info'].map((l) => Math.round(document.querySelector(l)!.scrollTop)));
  // Con el ratón directo: hover() puede desplazar la página antes de apuntar
  const apuntar = async (lado: string) => {
    const c = (await page.locator(lado).boundingBox())!;
    await page.mouse.move(c.x + c.width / 2, c.y + c.height / 2);
  };
  await apuntar('.info');
  await page.mouse.wheel(0, 300);
  await expect.poll(lados).toEqual([0, 300]);
  await apuntar('.galeria');
  await page.mouse.wheel(0, 60);
  await expect.poll(lados).toEqual([60, 300]);
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test.describe('Clientes y carrito vacío', () => {
  test('antes del código se explica dónde saldrá la lista y después aparece la del cliente', async ({ page }) => {
    await page.route('**/api/mis-cotizaciones/codigo', (r) => r.fulfill({ status: 204 }));
    await page.route('**/api/mis-cotizaciones', (r) =>
      r.fulfill({
        json: { nombre: 'Laura', cotizaciones: [{ id: 9, tipo: 'cotizacion', producto: 'Playera Polo Trimen', talla: '40', piezas: 5, total: null, fecha: '2026-12-29T20:36:00Z', lineas: [{ color: 'Azul', cantidad: 5 }] }] },
      }),
    );
    await page.goto('/clientes');
    const aviso = page.getByText('Aquí aparecerán todas las cotizaciones que hiciste.');
    await expect(aviso).toBeVisible();
    await page.getByLabel('Correo con el que cotizaste').fill('laura@correo.example');
    await page.getByRole('button', { name: 'Enviarme el código' }).click();
    await page.getByLabel('Código').fill('123456');
    await page.getByRole('button', { name: 'Ver mis cotizaciones' }).click();
    await expect(page.locator('.historial article.cliente')).toContainText('COT-0009 · Playera Polo Trimen');
    await expect(aviso).toHaveCount(0);
  });

  test('el carrito vacío muestra su ilustración centrada', async ({ page }) => {
    await page.goto('/carrito');
    const dibujo = page.locator('app-carrito-vacio');
    await expect(dibujo).toBeVisible();
    await expect(page.getByText('Tu carrito está vacío.')).toBeVisible();
    const desvio = await dibujo.evaluate((e) => {
      const r = e.getBoundingClientRect();
      return Math.abs(r.left + r.width / 2 - document.documentElement.clientWidth / 2);
    });
    expect(desvio).toBeLessThan(2);
  });
});

test.describe('Carrito y Levantar pedido', () => {
  const respuesta = (id: number, tipo: string) => ({
    status: 201, contentType: 'application/json',
    body: JSON.stringify({ id, tipo, producto: 'Playera Polo Trimen', talla: '40', cantidad: 4, total: null, fecha: new Date().toISOString(), lineas: [{ color: 'Azul', cantidad: 4 }] }),
  });

  test('Agregar al carrito lleva de inmediato al carrito y ahí se ve la camisa, aunque no se haya elegido talla', async ({ page }) => {
    await page.goto('/producto/polo-trimen');
    await page.getByRole('spinbutton', { name: 'Total de piezas' }).fill('4');
    await page.getByRole('button', { name: 'Azul', exact: true }).first().click();
    await page.getByRole('button', { name: 'Agregar al carrito' }).click();

    await expect(page).toHaveURL(/\/carrito$/);
    // Aviso: cuadro negro, palomita y texto verde
    const aviso = page.getByText('Agregado al carrito');
    await expect(aviso).toBeVisible();
    await expect(aviso.locator('svg')).toBeVisible();
    const estilo = await aviso.evaluate((el) => ({ fondo: getComputedStyle(el).backgroundColor, texto: getComputedStyle(el).color }));
    expect(estilo).toEqual({ fondo: 'rgb(10, 10, 10)', texto: 'rgb(74, 222, 128)' });
    await expect(page.getByRole('link', { name: /Carrito: 1 prenda, 4 piezas/ })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Playera Polo Trimen' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Playera Polo Trimen' })).toBeVisible();
    await expect(page.getByText('4 azules', { exact: true })).toBeVisible();

    // La talla se elige en el carrito; sin ella no se levanta el pedido
    await page.getByLabel('Nombre completo').fill('Cliente Sin Talla');
    await page.getByLabel('Correo').fill('sin.talla@correo.example');
    await page.getByLabel('Dirección de envío').fill('Calle Falsa 123, Col. Centro');
    await page.getByRole('button', { name: 'Levantar pedido' }).click();
    await expect(page.getByText('Elige la talla de esta prenda.')).toBeVisible();
    await page.getByRole('combobox', { name: 'Talla de Playera Polo Trimen' }).selectOption('40');
    await expect(page.getByText('Elige la talla de esta prenda.')).toBeHidden();

    await page.getByRole('button', { name: 'Quitar Playera Polo Trimen del carrito' }).click();
    await expect(page.getByText('Tu carrito está vacío.')).toBeVisible();
  });

  test('se puede elegir número, letra o ambos, y quitar uno', async ({ page }) => {
    await page.goto('/producto/polo-trimen');
    const opcion = (t: string) => page.locator('.talla span', { hasText: new RegExp(`^${t}$`) });
    const elegida = page.locator('legend', { hasText: 'Talla' }).locator('.valor');
    await opcion('36').click();
    await opcion('M').click();
    await expect(elegida).toHaveText('36 / M');
    await opcion('36').click();
    await expect(elegida).toHaveText('M');
    await opcion('38').click();
    await page.getByRole('button', { name: /carrito/i }).last().click();
    const numero = page.getByRole('combobox', { name: 'Talla de Playera Polo Trimen' });
    const letra = page.getByRole('combobox', { name: 'Tamaño de Playera Polo Trimen' });
    await expect(numero).toHaveValue('38');
    await expect(letra).toHaveValue('M');
    await numero.selectOption('');
    await expect(letra).toHaveValue('M');
    await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('uni-carrito') ?? '[]')[0].talla)).toBe('M');
  });

  test('la talla elegida en la ficha llega al carrito', async ({ page }) => {
    await page.goto('/producto/polo-trimen');
    await page.locator('.talla span', { hasText: /^36$/ }).click();
    await page.getByRole('button', { name: 'Agregar al carrito' }).click();
    await expect(page).toHaveURL(/\/carrito$/);
    await expect(page.getByRole('combobox', { name: 'Talla de Playera Polo Trimen' })).toHaveValue('36');
  });

  test('levantar el pedido desde el carrito envía cada prenda con tipo pedido y vacía el carrito', async ({ page }) => {
    const enviados: { tipo?: string; producto?: string }[] = [];
    await page.route('**/api/pedidos', async (route) => {
      enviados.push(route.request().postDataJSON());
      await route.fulfill(respuesta(10 + enviados.length, 'pedido'));
    });
    for (const slug of ['polo-trimen', 'polo-versa']) {
      await page.goto(`/producto/${slug}`);
      await page.locator('.talla span', { hasText: /^40$/ }).click();
      await page.getByRole('button', { name: 'Agregar al carrito' }).click();
      await expect(page).toHaveURL(/\/carrito$/);
    }
    // La página del carrito se carga bajo demanda: se espera a que esté antes de escribir
    await expect(page.getByRole('heading', { level: 1, name: 'Tu carrito' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Carrito: 2 prendas/ })).toBeVisible();
    await llenarCotizacion2(page);
    await page.getByRole('button', { name: 'Levantar pedido' }).click();
    await expect(page.getByRole('status')).toContainText('PED-0011');
    await expect(page.getByRole('status')).toContainText('PED-0012');
    expect(enviados.map((e) => e.tipo)).toEqual(['pedido', 'pedido']);
    expect(enviados.map((e) => e.producto)).toEqual(['polo-trimen', 'polo-versa']);
    await expect(page.getByRole('link', { name: /Carrito: 0 prendas/ })).toBeVisible();
    await expect(page.locator('.confirmacion app-palomita')).toBeInViewport();
  });

  test('la ficha de la prenda no tiene Levantar pedido: solo está arriba a la derecha', async ({ page }) => {
    await page.goto('/producto/polo-trimen');
    await expect(page.getByRole('button', { name: 'Levantar pedido' })).toHaveCount(0);
    await expect(page.getByRole('main').getByText('Levantar pedido')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Agregar al carrito' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cotizar', exact: true })).toHaveCount(0);
  });

  test('la bienvenida solo tiene Catálogo, Clientes y Cotizar (sin Levantar pedido ni carrito)', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.removeItem('uni-bienvenida'));
    await page.goto('/');
    const bienvenida = page.getByRole('dialog', { name: 'Bienvenida a Uni +' });
    const menu = bienvenida.locator('.menu');
    await expect(menu.getByRole('button')).toHaveText(['Catálogo', 'Clientes', 'Cotizar']);
    await expect(bienvenida.getByRole('button', { name: 'Levantar pedido' })).toHaveCount(0);
    await expect(bienvenida.getByRole('link', { name: /Carrito/ })).toHaveCount(0);
    await expect(bienvenida.getByRole('button', { name: /Carrito|Agregar al carrito/ })).toHaveCount(0);
  });
});

async function llenarCotizacion2(page: Page) {
  await page.getByLabel('Nombre completo').fill('Cliente Carrito');
  await page.getByLabel('Correo').fill('cliente.carrito@correo.example');
  await page.getByLabel('Dirección de envío').fill('Calle Falsa 123, Col. Centro');
}

test.describe('Cabecera y rutas', () => {
  test('Levantar pedido está arriba a la derecha junto al carrito y lleva al carrito', async ({ page }, info) => {
    // En el celular la cabecera solo deja el carrito (Cotizar y Levantar pedido se ocultan por falta de espacio)
    test.skip(info.project.name === 'movil', 'cabecera reducida en móvil');
    await page.goto('/');
    const cabecera = page.getByRole('banner');
    await expect(cabecera.getByRole('link', { name: /Carrito:/ })).toBeVisible();
    await expect(cabecera.getByRole('link', { name: 'Cotizar' })).toBeVisible();
    await cabecera.getByRole('link', { name: 'Levantar pedido' }).click();
    await expect(page).toHaveURL(/\/carrito$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Tu carrito' })).toBeVisible();
  });

  test('las páginas se cargan bajo demanda: Clientes pide el acceso del equipo antes de mostrar datos', async ({ page }) => {
    await page.goto('/equipo');
    await expect(page.getByRole('heading', { level: 1, name: 'Clientes' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Acceso del equipo' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Nuevo cliente' })).toBeHidden();
  });
});

test.describe('Bienvenida y colores de la marca', () => {
  test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.removeItem('uni-bienvenida')));
  const bienvenida = (page: Page) => page.getByRole('dialog', { name: 'Bienvenida a Uni +' });

  test('al refrescar la página vuelve el panel de bienvenida', async ({ page }) => {
    await page.goto('/');
    await expect(bienvenida(page)).toBeVisible();
    await bienvenida(page).getByRole('button', { name: 'Entrar al catálogo' }).click();
    await expect(bienvenida(page)).toBeHidden();
    await page.reload();
    await expect(bienvenida(page)).toBeVisible();
  });

  test('al refrescar desde otra página también vuelve la bienvenida y al entrar se ve esa página', async ({ page }) => {
    await page.goto('/carrito');
    await expect(bienvenida(page)).toBeVisible();
    await bienvenida(page).getByRole('button', { name: 'Entrar al catálogo' }).click();
    await expect(bienvenida(page)).toBeHidden();
    await expect(page.getByRole('heading', { level: 1, name: 'Tu carrito' })).toBeVisible();
  });

  test('pulsar el logo de la cabecera lleva al panel principal (catálogo) y no a la bienvenida', async ({ page }) => {
    await page.goto('/carrito');
    await bienvenida(page).getByRole('button', { name: 'Entrar al catálogo' }).click();
    await expect(bienvenida(page)).toBeHidden();
    await page.getByRole('link', { name: 'Uni +, ir al panel principal' }).click();
    await expect(bienvenida(page)).toBeHidden();
    await expect(page).toHaveURL(/localhost:\d+\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Vestir bien a tu equipo');
  });

  test('el menú de la bienvenida se enciende al pasar el cursor y con «reducir movimiento» nada viaja', async ({ page, isMobile }) => {
    test.skip(!!isMobile, 'sin cursor en el celular');
    await page.goto('/');
    const boton = bienvenida(page).getByRole('button', { name: 'Clientes', exact: true });
    const luz = boton.locator('.luz');
    await expect(luz).toHaveCSS('opacity', '0');
    await boton.hover();
    await expect(luz).toHaveCSS('opacity', '1');
    await expect(luz.locator('i').first()).toHaveCSS('animation-play-state', 'running');
    await page.mouse.move(2, 400);
    await expect(luz).toHaveCSS('opacity', '0');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await boton.hover();
    await expect(luz).toHaveCSS('opacity', '1');
    await expect(luz.locator('i').first()).toBeHidden();
  });

  const nombrePrenda = (page: Page) => bienvenida(page).locator('figcaption strong');

  test('la prenda de la bienvenida cambia sola y se detiene con el cursor encima', async ({ page }) => {
    await page.goto('/');
    const primera = await nombrePrenda(page).innerText();
    await expect(nombrePrenda(page)).not.toHaveText(primera, { timeout: 8000 });
    await bienvenida(page).locator('figure').hover();
    const detenida = await nombrePrenda(page).innerText();
    await page.waitForTimeout(3800);
    await expect(nombrePrenda(page)).toHaveText(detenida);
  });

  test('la bienvenida no tiene botón de pausa y los 4 datos caben sin partir los títulos', async ({ page }) => {
    await page.setViewportSize({ width: 920, height: 760 });
    await page.goto('/');
    await expect(bienvenida(page).getByRole('button', { name: /cambio de prendas/ })).toHaveCount(0);
    const titulos = bienvenida(page).getByRole('list', { name: 'Lo que encontrarás' }).locator('b');
    await expect(titulos).toHaveCount(4);
    await page.evaluate(() => document.fonts.ready);
    const lineas = await titulos.evaluateAll((bs) => bs.map((b) => Math.round(b.clientHeight / parseFloat(getComputedStyle(b).lineHeight))));
    expect(lineas).toEqual([1, 1, 1, 1]);
    // nowrap impide partirse: además, ninguno se sale de su columna
    expect(await titulos.evaluateAll((bs) => bs.every((b) => b.scrollWidth <= b.parentElement!.clientWidth))).toBe(true);
  });

  test('la bienvenida ya no tiene «Cómo cotizar» ni invita a desplazarse', async ({ page }) => {
    await page.goto('/');
    await expect(bienvenida(page).getByRole('heading', { level: 2, name: 'Qué gusto verte por aquí.' })).toBeVisible();
    await expect(bienvenida(page).getByText(/Cómo cotizar|desplázate/i)).toHaveCount(0);
  });

  test('el «+» de la bienvenida se vuelve estrella a los 3,5 s y regresa 5 s después', async ({ page }) => {
    const signo = bienvenida(page).locator('app-signo-estrella');
    const estrella = () => signo.evaluate((e) => Number((e as HTMLElement).style.getPropertyValue('--m')));
    await page.clock.install();
    await page.goto('/');
    await expect(signo).toHaveText('+');
    expect(await estrella()).toBe(0);
    // Se adelanta el reloj a pasos hasta ver cada figura completa: no depende de lo rápido que vaya la máquina
    const adelantarHasta = (m: number) =>
      expect
        .poll(
          async () => {
            await page.clock.runFor(250);
            return estrella();
          },
          { timeout: 20_000, intervals: [0] },
        )
        .toBe(m);
    await adelantarHasta(1);
    await adelantarHasta(0);
  });

  test('las líneas del fondo no se cruzan y se mueven despacio', () => {
    for (const [ancho, alto] of [[1920, 1080], [1366, 768], [390, 844]]) {
      const base = { ancho, alto, foco: alto * 0.86, paso: 10, lineas: 17, primarias: [2, 8, 13], fase: 0.22, amplitud: 22 };
      for (let t = 0; t < 180; t += 3) {
        const ahora = corriente({ ...base, t }).lineas;
        const despues = corriente({ ...base, t: t + 0.1 }).lineas;
        ahora.forEach((ys, i) =>
          ys.forEach((y, j) => {
            if (i && y - ahora[i - 1][j] < SEPARACION) throw new Error(`líneas ${i - 1} y ${i} demasiado juntas en t=${t}`);
            if (Math.abs(despues[i][j] - y) > 2) throw new Error(`línea ${i} va a más de 20 px/s en t=${t}`);
          }),
        );
      }
    }
  });

  test('con «reducir movimiento» la prenda no avanza sola', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const primera = await nombrePrenda(page).innerText();
    await page.waitForTimeout(3800);
    await expect(nombrePrenda(page)).toHaveText(primera);
  });

  test('la prenda de la bienvenida flota como máximo 8 px hacia arriba y el pie no se mueve', async ({ page }) => {
    await page.goto('/');
    const pie = bienvenida(page).locator('figcaption');
    const flota = bienvenida(page).locator('.flota');
    const ir = (ms: number) =>
      flota.evaluate((el, t) => {
        const animacion = el.getAnimations()[0];
        animacion.pause();
        animacion.currentTime = t;
        return new DOMMatrix(getComputedStyle(el).transform).m42;
      }, ms);
    const alturas: number[] = [];
    // Un ciclo completo de 7 s, tras el 1,1 s de la entrada
    for (let ms = 1100; ms <= 8100; ms += 500) alturas.push(await ir(ms));
    expect(Math.min(...alturas)).toBeCloseTo(-8, 1);
    expect(Math.max(...alturas)).toBeLessThanOrEqual(0);
    await ir(1100);
    const abajo = await pie.boundingBox();
    await ir(4600);
    expect(await pie.boundingBox()).toEqual(abajo);
  });

  test('con «reducir movimiento» la bienvenida se ve de inmediato, sin entrada ni levitación', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await expect(bienvenida(page)).toBeVisible();
    const estado = await bienvenida(page).evaluate((el) => ({
      animaciones: el.getAnimations({ subtree: true }).filter((a) => a instanceof CSSAnimation).length,
      opacidades: ['.barra', '.texto-col .rotulo', 'app-titulo-luz', '.texto', '.acciones', '.shirt-enter', 'figcaption', '.datos'].map(
        (s) => getComputedStyle(el.querySelector(s)!).opacity,
      ),
    }));
    expect(estado.animaciones).toBe(0);
    expect(estado.opacidades).toEqual(Array(8).fill('1'));
  });

  test('la bienvenida y el panel principal usan los mismos colores de la marca', async ({ page }) => {
    await page.goto('/');
    await expect(bienvenida(page)).toBeVisible();
    const colores = await page.evaluate(() => {
      const raiz = getComputedStyle(document.documentElement);
      const cortina = getComputedStyle(document.querySelector('app-bienvenida .cortinas i')!).backgroundColor;
      return { pavo: raiz.getPropertyValue('--pavo').trim(), acento: raiz.getPropertyValue('--acento').trim(), cielo: raiz.getPropertyValue('--cielo').trim(), neon: raiz.getPropertyValue('--neon').trim(), cortina };
    });
    // Los tokens del panel principal son los de la bienvenida: no hay dos copias del color
    expect(colores.acento).toBe(colores.pavo);
    expect(colores.neon).toBe(colores.cielo);
    expect(colores.cortina).toBe('rgb(10, 92, 122)');

    await bienvenida(page).getByRole('button', { name: 'Entrar al catálogo' }).click();
    await expect(bienvenida(page)).toBeHidden();
    const principal = await page.getByRole('link', { name: /^Ver los \d+ modelos$/ }).evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(principal).toBe('rgb(7, 70, 95)'); // azul pavo profundo, el de los botones principales
  });
});

test.describe('Ventana de categorías de la bienvenida', () => {
  test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.removeItem('uni-bienvenida')));
  const bienvenida = (page: Page) => page.getByRole('dialog', { name: 'Bienvenida a Uni +' });
  const ventana = (page: Page) => page.locator('app-ventana-categoria dialog');
  const dato = (page: Page, titulo: string) => bienvenida(page).getByRole('button', { name: `Ver ${titulo}` });
  const TITULOS = [`${TOTAL} modelos`, 'Piqué y dry fit', 'Tallas 28 a 48', 'Bordado incluido'];

  test('cada dato de la franja abre su ventana y Esc la cierra devolviendo el foco', async ({ page }) => {
    await page.goto('/');
    for (const titulo of TITULOS) {
      await dato(page, titulo).click();
      await expect(page.getByRole('dialog', { name: titulo })).toBeVisible();
      await expect(ventana(page).getByRole('tab', { name: titulo })).toHaveAttribute('aria-selected', 'true');
      await page.keyboard.press('Escape');
      await expect(ventana(page)).toHaveCount(0);
      await expect(dato(page, titulo)).toBeFocused();
    }
  });

  test('las pestañas cambian con clic y flechas, y el clic fuera cierra', async ({ page }) => {
    await page.goto('/');
    await dato(page, `${TOTAL} modelos`).click();
    await ventana(page).getByRole('tab', { name: 'Tallas 28 a 48' }).click();
    await expect(page.getByRole('dialog', { name: 'Tallas 28 a 48' })).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(ventana(page).getByRole('tab', { name: 'Piqué y dry fit' })).toBeFocused();
    await expect(page.getByRole('dialog', { name: 'Piqué y dry fit' })).toBeVisible();
    await page.mouse.click(2, 2);
    await expect(ventana(page)).toHaveCount(0);
    await expect(dato(page, `${TOTAL} modelos`)).toBeFocused();
  });

  test('con la ventana abierta la bienvenida se queda quieta y al cerrar sigue', async ({ page }) => {
    await page.goto('/');
    const flota = () => bienvenida(page).locator('.flota').evaluate((e) => e.getAnimations()[0].playState);
    await dato(page, `${TOTAL} modelos`).click();
    await expect(ventana(page)).toBeVisible();
    expect(await flota()).toBe('paused');
    await ventana(page).getByRole('button', { name: 'Cerrar' }).click();
    await expect(ventana(page)).toHaveCount(0);
    expect(await flota()).toBe('running');
  });

  test('en modelos se cambia el color y «Ver ficha» entra a la prenda', async ({ page }) => {
    await page.goto('/');
    await dato(page, `${TOTAL} modelos`).click();
    const colores = ventana(page).getByRole('group', { name: 'Colores de Camisa Elegant' });
    const foto = ventana(page).getByRole('img', { name: 'Camisa Elegant' });
    await colores.getByRole('button', { name: 'Azul' }).click();
    await expect(colores.getByRole('button', { name: 'Azul' })).toHaveAttribute('aria-pressed', 'true');
    await expect(foto).toHaveAttribute('src', /^\/variantes\/.+\.avif$/);
    await expect(ventana(page).getByRole('list', { name: 'Todo el catálogo' })).toContainText(`${POLOS} polos`);
    await ventana(page).locator('article', { hasText: 'Camisa Elegant' }).getByRole('link', { name: 'Ver ficha' }).click();
    await expect(bienvenida(page)).toBeHidden();
    await expect(page).toHaveURL(/\/producto\/camisa-elegant$/);
  });

  test('en bordado la cotización avanza sola y al final invita a empezar', async ({ page }) => {
    await page.clock.install();
    await page.goto('/');
    await bienvenida(page).getByRole('button', { name: /Bordado incluido/ }).click();
    const demo = ventana(page).locator('app-demo-cotizacion');
    const actual = demo.locator('[aria-current="step"]');
    await expect(actual).toHaveText('Paso 1: Elige tu prenda');
    const adelantarHasta = (listo: () => Promise<boolean>) =>
      expect
        .poll(async () => (await page.clock.runFor(500), listo()), { timeout: 30_000, intervals: [0] })
        .toBe(true);
    await adelantarHasta(async () => (await actual.textContent())!.includes('Paso 2'));
    // Se salta al último paso para no esperar el recorrido entero
    await demo.getByRole('button', { name: /Paso 6/ }).click();
    await page.mouse.move(2, 2);
    await adelantarHasta(async () => (await demo.locator('.final.visible').count()) === 1);
    await page.clock.runFor(1000);
    await demo.getByRole('button', { name: 'Empezar mi cotización' }).click();
    await expect(bienvenida(page)).toHaveCount(0);
    await expect(page.locator('article.tarjeta')).toHaveCount(TOTAL);
  });

  test('en tallas se cambia de talla con botones y flechas, en hombre y en mujer', async ({ page }) => {
    await page.goto('/');
    await dato(page, 'Tallas 28 a 48').click();
    const talla = ventana(page).locator('output');
    await ventana(page).getByRole('button', { name: '44', exact: true }).click();
    await expect(talla).toHaveText('44');
    await ventana(page).getByRole('slider', { name: 'Talla' }).press('ArrowRight');
    await expect(talla).toHaveText('46');
    await expect(ventana(page).getByText('En sombra: talla 44')).toBeVisible();
    await ventana(page).getByRole('button', { name: 'Mujer' }).click();
    await ventana(page).getByRole('button', { name: 'XXXG', exact: true }).click();
    await expect(talla).toHaveText('XXXG');
  });
});

test.describe('Ventanas de «Cómo cotizar»', () => {
  const ventana = (page: Page) => page.locator('app-ventana-categoria dialog');
  const PASOS = ['Elige modelo y color', 'Elige tu talla', 'Cotiza en un clic'];

  test('cada paso abre su ventana con las tres pestañas y Esc devuelve el foco', async ({ page }) => {
    await page.goto('/');
    for (const titulo of PASOS) {
      const paso = page.locator('.lista-pasos').getByRole('button', { name: titulo });
      await paso.click();
      await expect(page.getByRole('dialog', { name: titulo })).toBeVisible();
      await expect(ventana(page).getByRole('tab')).toHaveText(PASOS.map((t) => new RegExp(t)));
      await page.keyboard.press('Escape');
      await expect(ventana(page)).toHaveCount(0);
      await expect(paso).toBeFocused();
    }
  });

  test('el video se repite solo, sin pausa con el ratón encima y con la cámara fija', async ({ page }) => {
    await page.clock.install();
    await page.goto('/');
    await page.locator('.lista-pasos').getByRole('button', { name: 'Elige tu talla' }).click();
    const demo = ventana(page).locator('app-demo-cotizacion');
    await demo.locator('.cine').hover();
    const actual = demo.locator('[aria-current="step"]');
    const adelantarHasta = (texto: string) =>
      expect
        .poll(async () => (await page.clock.runFor(500), actual.textContent()), { timeout: 30_000, intervals: [0] })
        .toContain(texto);
    await adelantarHasta('Mujer');
    await adelantarHasta('Hombre'); // volvió a empezar
    await adelantarHasta('Mujer');
    expect(await demo.locator('.camara').evaluateAll((c) => c.map((e) => getComputedStyle(e).transform))).toEqual(['none', 'none']);
  });
});

test.describe('Arreglos del celular', () => {
  test.skip(({ isMobile }) => !isMobile, 'solo aplica en celular');

  test('«Agregar al carrito» está a la vista al abrir la ficha y los botones de piezas miden 44 px', async ({ page }) => {
    await page.goto('/producto/polo-storm');
    await expect(page.getByRole('button', { name: 'Agregar al carrito' })).toBeInViewport({ ratio: 1 });
    for (const b of await page.locator('.paso button').all()) {
      const caja = (await b.boundingBox())!;
      expect(Math.min(caja.width, caja.height)).toBeGreaterThanOrEqual(44);
    }
  });

  test('al faltar datos, el foco va al primer campo con error, y cada campo queda unido a su mensaje', async ({ page }) => {
    await page.goto('/producto/polo-storm');
    await alCarrito(page);
    await page.getByRole('button', { name: 'Cotizar', exact: true }).click();
    const talla = page.getByLabel('Talla de Playera Polo Storm');
    await expect(talla).toBeFocused();
    await expect(talla).toHaveAccessibleDescription('Elige la talla de esta prenda.');
    await expect(page.getByLabel('Correo')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByLabel('Correo')).toHaveAccessibleDescription('Escribe un correo válido.');
    // con menos de 16 px, Safari en iPhone acerca la página al tocar el campo
    for (const campo of await page.locator('select, .campos :is(input, textarea)').all()) await expect(campo).toHaveCSS('font-size', '16px');
  });

  test('si no hay resultados en una categoría, lo dice y permite buscar en todo', async ({ page }) => {
    await page.goto('/');
    await page.locator('.chip', { hasText: 'Camisas' }).click();
    await page.getByRole('searchbox').fill('chamarra');
    await expect(page.getByText('No encontramos prendas para “chamarra” en Camisas.')).toBeVisible();
    await page.getByRole('button', { name: 'Buscar en todo el catálogo' }).click();
    await expect(page.locator('article.tarjeta').first()).toBeVisible();
  });

  test('a 320 px ninguna página del recorrido se mueve de lado', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    for (const ruta of ['/', '/producto/polo-storm', '/carrito']) {
      await page.goto(ruta);
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    }
  });
});

test('de la caja de la portada salen dos polos de la misma tela y cada una lleva a su ficha', async ({ page }) => {
  await page.goto('/');
  const caja = page.locator('app-caja-polos');
  await caja.scrollIntoViewIfNeeded();
  await expect(caja).toHaveClass(/abierta/);
  await expect(caja.locator('.fibras')).toContainText(/poliéster\s*50%\s*algodón\s*50%/);
  // flota sin parar: se activa con el teclado, que no espera a que se quede quieta
  await caja.getByRole('link', { name: 'Ver Playera Polo Subem' }).press('Enter');
  await expect(page).toHaveURL(/\/producto\/polo-subem$/);
});

test('los carteles muestran cinco prendas y cada uno lleva a su ficha', async ({ page }) => {
  await page.goto('/');
  const carteles = page.locator('app-carteles .cartel');
  await expect(carteles).toHaveCount(5);
  await page.getByRole('link', { name: 'Camisa Elegant, 6 colores' }).click();
  await expect(page).toHaveURL(/\/producto\/camisa-elegant$/);
});

test.describe('Animación de los botones', () => {
  test('los botones se levantan al pasar el cursor y se hunden al pulsar', async ({ page }, info) => {
    test.skip(info.project.name === 'movil', 'sin cursor no hay hover');
    await page.goto('/producto/polo-trimen');
    const botones = [
      page.getByRole('button', { name: 'Agregar al carrito' }),
      page.getByRole('button', { name: 'Agregar una pieza al total' }),
      page.getByRole('banner').getByRole('link', { name: 'Levantar pedido' }),
      page.getByRole('banner').getByRole('link', { name: /Carrito:/ }),
    ];
    for (const boton of botones) {
      const reposo = await boton.evaluate((el) => getComputedStyle(el).translate);
      await boton.hover();
      await expect.poll(() => boton.evaluate((el) => getComputedStyle(el).translate)).toBe('0px -2px');
      expect(reposo).not.toBe('0px -2px');
      await page.mouse.down();
      await expect.poll(() => boton.evaluate((el) => parseFloat(getComputedStyle(el).scale))).toBeLessThan(1);
      // Se suelta fuera del botón: así se ve la pulsación sin que el botón se active
      await page.mouse.move(640, 5);
      await page.mouse.up();
    }
  });

  test('"Ver los modelos" del carrito vacío es un botón, no un texto subrayado', async ({ page }) => {
    await page.goto('/carrito');
    const ver = page.getByRole('link', { name: 'Ver los modelos' });
    await expect(ver).toBeVisible();
    await expect(ver).toHaveClass(/boton/);
    expect(await ver.evaluate((el) => getComputedStyle(el).textDecorationLine)).toBe('none');
    expect(await ver.evaluate((el) => getComputedStyle(el).borderRadius)).not.toBe('0px');
  });
});

test.describe('Aviso al enviar la cotización', () => {
  test('si el servidor no responde se avisa con claridad, en un aviso y debajo del formulario', async ({ page }) => {
    await page.route('**/api/pedidos', (route) => route.abort('connectionrefused'));
    await page.goto('/producto/polo-trimen');
    await llenarCotizacion(page, 'Cliente Sin Servidor');
    await page.getByRole('button', { name: 'Cotizar', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Acepto y cotizar' }).click();
    const aviso = page.getByRole('alert').filter({ hasText: 'No hay conexión con el servidor' }).first();
    await expect(aviso).toBeVisible();
    await expect(page.getByText('No hay conexión con el servidor', { exact: false }).last()).toBeVisible();
    await expect(page.getByText('Lo que no se envió sigue en tu carrito.')).toBeVisible();
    await expect(page.getByRole('status')).toHaveCount(0); // no se muestra una confirmación falsa
  });

  test('si el servidor rechaza los datos se dice qué revisar', async ({ page }) => {
    await page.route('**/api/pedidos', (route) => route.fulfill({ status: 400, contentType: 'application/json', body: '{}' }));
    await page.goto('/producto/polo-trimen');
    await llenarCotizacion(page, 'Cliente Rechazado');
    await page.getByRole('button', { name: 'Cotizar', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Acepto y cotizar' }).click();
    await expect(page.getByText('El servidor no aceptó los datos', { exact: false }).first()).toBeVisible();
  });

  test('si la cotización se guarda pero el correo no sale, no se dice que se envió', async ({ page }) => {
    await page.route('**/api/pedidos', (route) =>
      route.fulfill({
        status: 201, contentType: 'application/json',
        body: JSON.stringify({ id: 31, tipo: 'cotizacion', producto: 'Playera Polo Trimen', talla: '40', cantidad: 1, total: null, fecha: new Date().toISOString(), lineas: [{ color: 'Original', cantidad: 1 }], correoEnviado: false }),
      }),
    );
    await page.goto('/producto/polo-trimen');
    await llenarCotizacion(page, 'Cliente Sin Correo');
    await page.getByRole('button', { name: 'Cotizar', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Acepto y cotizar' }).click();
    await expect(page.getByRole('status')).toContainText('COT-0031');
    await expect(page.getByRole('status')).toContainText('el correo no se pudo enviar');
    await expect(page.getByRole('dialog', { name: 'Tu cotización quedó guardada' })).toBeVisible();
    await expect(page.getByText('Enviamos el correo a')).toHaveCount(0);
  });
});

test.describe('Botón Cotizar', () => {
  test('está habilitado; si faltan datos avisa cuáles y lleva a los campos con error', async ({ page }) => {
    await page.goto('/producto/polo-trimen');
    await alCarrito(page);
    const cotizar = page.getByRole('button', { name: 'Cotizar', exact: true });
    await expect(cotizar).toBeEnabled();
    await cotizar.click();
    const aviso = page.getByRole('alert').filter({ hasText: 'Faltan datos para cotizar: talla, nombre, correo, dirección.' });
    await expect(aviso).toBeVisible();
    await expect(page.getByRole('dialog')).toBeHidden();
    // El primer error queda a la vista, no escondido debajo del botón
    await expect(page.getByText('Elige la talla de esta prenda.')).toBeInViewport();
  });

  test('con todo completo abre la confirmación', async ({ page }) => {
    await page.goto('/producto/polo-trimen');
    await llenarCotizacion(page, 'Cliente Completo');
    await page.getByRole('button', { name: 'Cotizar', exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Antes de cotizar' })).toBeVisible();
  });
});

test.describe('Carga', () => {
  test('una foto que falla se vuelve a pedir y aparece', async ({ page }) => {
    let pedidas = 0;
    await page.route('**/trabajo-recorte/fersa.webp*', (r) => (pedidas++ === 0 ? r.abort() : r.continue()));
    await page.goto('/producto/overol-fersa');
    await expect.poll(() => page.getByRole('img', { name: 'Overol Completo Fersa' }).evaluate((i: HTMLImageElement) => i.naturalWidth), { timeout: 15_000 }).toBeGreaterThan(0);
    await expect(page.locator('.escena app-prenda-recortada')).not.toHaveClass(/cargando/);
  });

  test('los filtros acompañan al bajar y al elegir otra sección se vuelve al principio de la lista', async ({ page }) => {
    await page.goto('/');
    await page.locator('article.tarjeta').nth(8).scrollIntoViewIfNeeded();
    const chip = page.getByRole('button', { name: 'Equipo de trabajo', exact: true });
    await expect(page.getByRole('button', { name: 'Todas', exact: true })).toBeInViewport();
    await chip.click();
    await expect(page.locator('article.tarjeta')).toHaveCount(cuantas('Equipo de trabajo'));
    await expect(page.getByRole('heading', { level: 2, name: 'Equipo de trabajo' })).toBeInViewport();
  });

  test('los filtros se guardan al bajar y vuelven al subir', async ({ page }) => {
    await page.goto('/');
    await page.locator('article.tarjeta').nth(8).scrollIntoViewIfNeeded();
    const filtros = page.locator('.filtros');
    await page.evaluate(() => scrollBy({ top: 300, behavior: 'instant' }));
    await expect(filtros).toHaveClass(/guardados/);
    await page.evaluate(() => scrollBy({ top: -100, behavior: 'instant' }));
    await expect(filtros).not.toHaveClass(/guardados/);
  });

  test('las camisas de las orillas no tapan las tarjetas ni ensanchan la página', async ({ page }) => {
    await page.goto('/');
    for (const width of [390, 820, 1100, 1440, 1512, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const m = await page.evaluate(() => {
        const [izq, der] = [...document.querySelectorAll('.orilla')].map((o) => o.getBoundingClientRect());
        const rejilla = document.querySelector('.rejilla')!.getBoundingClientRect();
        return { desborde: document.documentElement.scrollWidth - document.documentElement.clientWidth, izq: izq.right - rejilla.left, der: rejilla.right - (der.width ? der.left : innerWidth) };
      });
      expect(m.desborde, `a ${width}px`).toBe(0);
      expect(Math.max(m.izq, m.der), `a ${width}px`).toBeLessThanOrEqual(1);
    }
  });

  test('mientras llega la prenda hay esqueleto, y al llegar se quita sin mover el pie', async ({ page }) => {
    let soltar!: () => void;
    const espera = new Promise<void>((listo) => (soltar = listo));
    await page.route('**/polos-recorte/trimen.webp', async (route) => {
      await espera;
      await route.continue();
    });
    await page.goto('/producto/polo-trimen', { waitUntil: 'commit' });
    const prenda = page.locator('.galeria app-prenda-recortada');
    await expect(prenda).toHaveAttribute('aria-busy', 'true');
    await expect(prenda).toHaveClass(/cargando/);
    soltar();
    await expect(prenda).toHaveAttribute('aria-busy', 'false');
    await page.locator('ul.colores button.color', { hasText: 'Azul' }).click();
    await expect(prenda).toHaveAttribute('aria-busy', 'false', { timeout: 20000 });
    expect((await page.locator('main#principal').boundingBox())!.height).toBeGreaterThanOrEqual(page.viewportSize()!.height - 1);
  });
});

test.describe('anatomía de una camisa', () => {
  test.slow(); // sin GPU la escena WebGL dibuja despacio

  async function abrir(page: Page) {
    await page.goto('/');
    await page.locator('#anatomia').scrollIntoViewIfNeeded();
    await expect(page.locator('#anatomia .capitulo')).toHaveCount(7);
  }
  const irAlCapitulo = (page: Page, i: number) => page.locator('#anatomia .capitulo').nth(i).evaluate((c) => c.scrollIntoView({ behavior: 'instant' }));

  test('aparece al llegar al final, con sus 7 capítulos, y la figura cambia al desplazarse', async ({ page }) => {
    await abrir(page);
    await expect(page.getByRole('heading', { name: 'Anatomía de una camisa' })).toBeAttached();
    const figura = page.locator('#anatomia .figura-rotulo');
    await irAlCapitulo(page, 0);
    await expect(figura).toHaveText('Prenda Color Negro');
    await irAlCapitulo(page, 2);
    await expect(figura).toHaveText('FIG. 003 · El cuello');
    await irAlCapitulo(page, 5);
    await expect(figura).toHaveText('FIG. 006 · El bordado');
  });

  test('sin WebGL se queda la foto y todo el texto, sin errores', async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string, ...resto: unknown[]) {
        return tipo === 'webgl2' ? null : (original as Function).call(this, tipo, ...resto);
      } as typeof original;
    });
    const errores: string[] = [];
    page.on('pageerror', (e) => errores.push(e.message));
    page.on('console', (m) => m.type() === 'error' && !m.text().startsWith('Failed to load resource') && errores.push(m.text())); // sin backend, la API no contesta
    await abrir(page);
    await irAlCapitulo(page, 5);
    const apartado = page.locator('#anatomia');
    await expect(apartado.getByRole('img', { name: /camisa negra de manga corta/ })).toBeVisible();
    await expect(apartado.getByRole('button', { name: 'Mantén para bordar' })).toHaveCount(0);
    await expect(apartado.locator('.pastilla')).toBeHidden();
    await expect(apartado.getByText('Cada prenda incluye un bordado.')).toBeVisible();
    await expect(apartado.getByText('Todo vuelve a su lugar, y tu logo ya va en el pecho.')).toBeAttached();
    expect(errores).toEqual([]);
  });

  test('en 360px no hay desbordamiento horizontal', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await abrir(page);
    for (let i = 0; i < 7; i++) {
      await irAlCapitulo(page, i);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    }
  });

  test('al bajar, la prenda enseña el reverso y el logo se cose solo', async ({ page, isMobile }) => {
    await abrir(page);
    const bajar = (i: number, parte: number) =>
      page.locator('#anatomia .capitulo').nth(i).evaluate((c, p) => {
        const r = c.getBoundingClientRect();
        scrollTo({ top: scrollY + r.top + r.height * p - innerHeight * 0.5, behavior: 'instant' });
      }, parte);
    await irAlCapitulo(page, 0);
    const vista = (nombre: string) => page.locator('#anatomia .vistas').getByRole('button', { name: nombre, exact: true });
    await expect(vista('Frente')).toHaveAttribute('aria-pressed', 'true');
    for (const nombre of ['Reverso', 'Manga izquierda', 'Manga derecha', 'Frente']) {
      await vista(nombre).click();
      await expect(vista(nombre)).toHaveAttribute('aria-pressed', 'true');
    }
    await expect
      .poll(async () => {
        for (const p of [0.25, 0.3, 0.35, 0.45, 0.5, 0.55, 0.6]) {
          await bajar(0, p);
          await page.waitForTimeout(400);
          if ((await vista('Reverso').getAttribute('aria-pressed')) === 'true') return true;
        }
        return false;
      }, { timeout: 30_000 })
      .toBe(true);
    await irAlCapitulo(page, 5);
    const salida = page.locator('#anatomia output');
    await expect(salida).toHaveText('35 % bordado');
    await bajar(5, isMobile ? 0.3 : 0.75); // en celular el capítulo es más corto
    await expect.poll(async () => parseInt(await salida.innerText()) || 100).toBeGreaterThan(50);
  });

  test('tocar la tela ampliada quita la pista', async ({ page }) => {
    await abrir(page);
    await irAlCapitulo(page, 4);
    const pista = page.locator('#anatomia').getByText('Pasa la mano por la tela');
    await expect(pista).toBeVisible();
    await page.locator('#anatomia .marco').hover();
    await expect(pista).toHaveCount(0);
  });

  test('mantener el botón de bordar con el teclado sube el porcentaje', async ({ page }) => {
    await abrir(page);
    await irAlCapitulo(page, 5);
    const salida = page.locator('#anatomia output');
    await expect(salida).toHaveText('35 % bordado');
    await page.getByRole('button', { name: 'Mantén para bordar' }).focus();
    await page.keyboard.down('Space');
    // sin GPU hay pocos cuadros por segundo y cada uno borda como mucho 0,1 s: tarda más que en un equipo real
    await expect.poll(async () => parseInt(await salida.innerText()), { timeout: 25_000 }).toBeGreaterThan(50);
    await page.keyboard.up('Space');
  });
});
