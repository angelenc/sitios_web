import { expect, test, type Locator, type Page } from '@playwright/test';

const tarjeta = (page: Page, nombre: string): Locator =>
  page.locator('article.tarjeta').filter({ hasText: nombre });

const principal = (page: Page) => page.getByRole('navigation', { name: 'Principal' });

async function llenarCotizacion(page: Page, nombre: string) {
  await page.locator('.talla span', { hasText: /^40$/ }).click();
  await expect(page.getByRole('radio', { name: '40', exact: true })).toBeChecked();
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
  test('muestra las 28 prendas (17 polos, 4 camisas Oxford, 4 de equipo alimenticio y 3 gorras) con el color inicial', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('sienten');
    await expect(page.locator('article.tarjeta')).toHaveCount(28);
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
    await expect(page.locator('article.tarjeta')).toHaveCount(28);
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
    await expect(page.locator('article.tarjeta')).toHaveCount(28);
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
  test('el filtro muestra solo las 4 prendas y ninguna es un polo', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Equipo alimenticio', exact: true }).click();
    await expect(page.locator('article.tarjeta')).toHaveCount(4);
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
    await expect(page.locator('article.tarjeta')).toHaveCount(17);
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
  test('el filtro muestra solo las 3 gorras, con su sección y sin polos', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Gorras', exact: true }).click();
    await expect(page.locator('article.tarjeta')).toHaveCount(3);
    await expect(page.getByRole('heading', { level: 2, name: 'Gorras' })).toBeVisible();
    for (const nombre of ['Gorra Moun', 'Gorra Albein', 'Gorra Gerou']) {
      await expect(tarjeta(page, nombre)).toBeVisible();
    }
  });

  test('la búsqueda "gorra" encuentra las 3 y "camisa polo" sigue dando solo los 17 polos', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('searchbox').fill('gorra');
    await expect(page.locator('article.tarjeta')).toHaveCount(3);
    await page.getByRole('searchbox').fill('camisa polo');
    await expect(page.locator('article.tarjeta')).toHaveCount(17);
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
  test('el filtro muestra solo las 4 camisas, con su sección y sin polos', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Camisas', exact: true }).click();
    await expect(page.locator('article.tarjeta')).toHaveCount(4);
    await expect(page.getByRole('heading', { level: 2, name: 'Camisas Oxford' })).toBeVisible();
    for (const nombre of ['Camisa Taurus', 'Camisa Elegant', 'Camisa Imperial', 'Camisa Vermun']) {
      await expect(tarjeta(page, nombre)).toBeVisible();
    }
  });

  test('la búsqueda "oxford" encuentra las 4 camisas y "camisa polo" sigue dando solo los 17 polos', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('searchbox').fill('oxford');
    await expect(page.locator('article.tarjeta')).toHaveCount(4);
    await page.getByRole('searchbox').fill('camisa polo');
    await expect(page.locator('article.tarjeta')).toHaveCount(17);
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
    await llenarCotizacion(page, 'Prueba Reparto');
    await page.getByRole('button', { name: 'Cotizar', exact: true }).click();
    await expect(page.getByText('Reparte las 32 piezas entre los colores: faltan 2 por asignar.')).toBeVisible();
    await expect(page.getByRole('dialog')).toBeHidden();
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
    await campos(page).nombre.fill('  Ana   María  ');
    await campos(page).correo.fill('"Ana" <ana@correo.example>');
    await campos(page).direccion.fill('  Calle Falsa 123, Col. Centro  ');
    await page.getByRole('button', { name: 'Cotizar', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Acepto y cotizar' }).click();
    await expect(page.getByRole('status')).toContainText('COT-0003');
    await expect(page.getByRole('status')).toContainText('jonathansilvafajardo@gmail.com');
    await expect(page.getByText('Cotización enviada', { exact: true })).toBeVisible();
    expect(enviado.cliente).toEqual({ nombre: 'Ana María', correo: 'ana@correo.example', direccion: 'Calle Falsa 123, Col. Centro' });
  });

  test('un correo mal escrito muestra el error', async ({ page }) => {
    await page.goto('/producto/polo-trimen');
    await campos(page).nombre.fill('Ana Pérez');
    await campos(page).correo.fill('ana@correo');
    await campos(page).direccion.fill('Calle Falsa 123, Col. Centro');
    await page.locator('.talla span', { hasText: /^40$/ }).click();
    await page.getByRole('button', { name: 'Cotizar', exact: true }).click();
    await expect(page.getByText('Escribe un correo válido.')).toBeVisible();
    await expect(page.getByRole('dialog')).toBeHidden();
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
    await expect(page.getByText('4 azules')).toBeVisible();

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
  });

  test('la ficha de la prenda no tiene Levantar pedido: solo está arriba a la derecha', async ({ page }) => {
    await page.goto('/producto/polo-trimen');
    await expect(page.getByRole('button', { name: 'Levantar pedido' })).toHaveCount(0);
    await expect(page.getByRole('main').getByText('Levantar pedido')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Agregar al carrito' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Cotizar', exact: true })).toBeVisible();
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
    await expect(page.getByRole('heading', { level: 1 })).toContainText('sienten');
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

test.describe('Animación de los botones', () => {
  test('los botones se levantan al pasar el cursor y se hunden al pulsar', async ({ page }, info) => {
    test.skip(info.project.name === 'movil', 'sin cursor no hay hover');
    await page.goto('/producto/polo-trimen');
    const botones = [
      page.getByRole('button', { name: 'Cotizar', exact: true }),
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
    await expect(page.getByText('No pudimos enviar tu solicitud. No hay conexión con el servidor')).toBeVisible();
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
    await expect(page.getByRole('alert').filter({ hasText: 'Cotización guardada, pero el correo no se pudo enviar' })).toBeVisible();
    await expect(page.getByText('Enviamos el correo a')).toHaveCount(0);
  });
});

test.describe('Botón Cotizar', () => {
  test('está habilitado; si faltan datos avisa cuáles y lleva a los campos con error', async ({ page }) => {
    await page.goto('/producto/polo-trimen');
    const cotizar = page.getByRole('button', { name: 'Cotizar', exact: true });
    await expect(cotizar).toBeEnabled();
    await cotizar.click();
    const aviso = page.getByRole('alert').filter({ hasText: 'Faltan datos para cotizar: talla, nombre, correo, dirección.' });
    await expect(aviso).toBeVisible();
    await expect(page.getByRole('dialog')).toBeHidden();
    // El primer error queda a la vista, no escondido debajo del botón
    await expect(page.getByText('Elige una talla.')).toBeInViewport();
  });

  test('con todo completo abre la confirmación', async ({ page }) => {
    await page.goto('/producto/polo-trimen');
    await llenarCotizacion(page, 'Cliente Completo');
    await page.getByRole('button', { name: 'Cotizar', exact: true }).click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Antes de cotizar' })).toBeVisible();
  });
});

