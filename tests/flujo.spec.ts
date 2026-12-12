import { expect, test, type Locator, type Page } from '@playwright/test';

const tarjeta = (page: Page, nombre: string): Locator =>
  page.locator('article.tarjeta').filter({ hasText: nombre });

const principal = (page: Page) => page.getByRole('navigation', { name: 'Principal' });

async function llenarCotizacion(page: Page, nombre: string) {
  await page.locator('.talla span', { hasText: /^40$/ }).click();
  await expect(page.getByRole('radio', { name: '40', exact: true })).toBeChecked();
  await page.getByLabel('Nombre completo').fill(nombre);
  await page.getByLabel('Correo').fill('cliente.prueba@correo.example');
  await page.getByLabel('Dirección de envío').fill('Calle Falsa 123, Col. Centro');
}

// La bienvenida tapa la portada: las pruebas parten ya dentro del catálogo
test.beforeEach(({ page }) => page.addInitScript(() => sessionStorage.setItem('uni-bienvenida', '1')));

test.describe('Catálogo', () => {
  test('muestra las 17 playeras polo con el color inicial', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('sienten');
    await expect(page.locator('article.tarjeta')).toHaveCount(17);
    const foto = tarjeta(page, 'Playera Polo Trimen').getByRole('img', { name: 'Playera Polo Trimen' });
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
      await expect(foto).toHaveAttribute('src', /^blob:/);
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
    await expect(page.locator('article.tarjeta')).toHaveCount(17);
    await expect(page.getByText('17 prendas')).toBeVisible();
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
    await expect(page.locator('article.tarjeta')).toHaveCount(17);
    await expect(page.getByRole('searchbox')).toHaveValue('');
  });

  test('filtro por categoría marca el chip activo', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Hombre', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Hombre', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('article.tarjeta')).toHaveCount(14);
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

test.describe('Detalle y cotización', () => {
  test('no cotiza sin datos y muestra los errores', async ({ page }) => {
    await page.goto('/producto/polo-clintec');
    await page.getByRole('button', { name: 'Cotizar' }).click();
    await expect(page.getByText('Elige una talla.')).toBeVisible();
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

    await expect(page.getByRole('status')).toContainText('Tu solicitud está en camino');
    await expect(page.getByText(/COT-\d{4}/)).toBeVisible();
    await expect(page.getByText(/Enviamos una copia a servicio@minet\.example/)).toBeVisible();

    await principal(page).getByRole('link', { name: 'Clientes' }).click();
    const cliente = page.locator('article.cliente').filter({ hasText: 'Cliente Flujo Completo' });
    await expect(cliente).toBeVisible();
    await expect(cliente).toContainText('1 cotización');
  });

  test('producto inexistente muestra mensaje de regreso', async ({ page }) => {
    await page.goto('/producto/no-existe');
    await expect(page.getByText('No encontramos esa prenda.')).toBeVisible();
    await page.getByRole('link', { name: 'Volver al catálogo' }).click();
    await expect(page.locator('article.tarjeta')).toHaveCount(17);
  });
});

test.describe('Clientes', () => {
  test('lista los clientes de prueba', async ({ page }) => {
    await page.goto('/clientes');
    await expect(page.getByText('2 clientes')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Ana Torres' })).toBeVisible();
  });

  test('el registro manual valida y luego guarda', async ({ page }) => {
    await page.goto('/clientes');
    await page.getByRole('button', { name: 'Guardar cliente' }).click();
    await expect(page.getByText('Escribe tu nombre (mínimo 3 letras).')).toBeVisible();

    await page.getByLabel('Nombre completo').fill('Marta Ruiz');
    await page.getByLabel('Correo').fill('marta@correo.example');
    await page.locator('textarea').fill('Av. Juárez 500, Monterrey');
    await page.getByRole('button', { name: 'Guardar cliente' }).click();

    await expect(page.getByRole('status')).toContainText('Cliente guardado: Marta Ruiz.');
    await expect(page.getByText('3 clientes')).toBeVisible();
    await expect(page.getByLabel('Nombre completo')).toHaveValue('');
  });

  test('el buscador filtra por nombre', async ({ page }) => {
    await page.goto('/clientes');
    await page.getByRole('searchbox').fill('luis');
    await expect(page.getByText('1 cliente', { exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Luis Medina' })).toBeVisible();
  });
});
