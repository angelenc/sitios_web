# Auditoría en celular: catálogo → ficha → carrito → cotizar

2026-12-31, a 375 × 812 px, con la API simulada (no se envió ni se guardó nada). Medido en Chromium, no en un iPhone. **Los 5 están corregidos (2026-12-31);** las pruebas están en «Arreglos del celular» de `tests/flujo.spec.ts`. También se corrigió la cabecera, que a 320 px movía la página de lado. En el 4 se eligió el botón fijo.

Ninguna propuesta cambia colores, letras ni estilo de la marca.

| # | Problema | Dónde | Arreglo propuesto |
|---|---|---|---|
| 1 | **Los campos miden 14 px.** Safari en iPhone acerca la página al tocar un campo de menos de 16 px. Afecta a nombre, correo, dirección, tallas del carrito y total de piezas. | `src/styles.scss:141` (`.campo`), `src/app/pages/carrito/carrito.page.scss:159`, `src/app/pages/producto/producto.page.scss:542` | 16 px en los campos en celular; las etiquetas se quedan igual |
| 2 | **Los errores no se distinguen ni se anuncian bien.** «Elige la talla de esta prenda» sale gris, no rojo: `.datos p` le gana a `.error`. Los campos con error no cambian de borde ni llevan `aria-invalid` o `aria-describedby`, y el foco se queda en «Cotizar». El aviso negro tapa otro mensaje durante 7 s. | `src/app/pages/carrito/carrito.page.scss:44`, `src/app/components/campos-cliente/campos-cliente.component.html:16`, `src/app/pages/carrito/carrito.page.ts` (`completo`) | Talla en rojo, borde de error, campo unido a su mensaje y foco en el primer error |
| 3 | **Los − y + de cada color miden 32 × 27 px**, seis filas seguidas, y el nombre del color 26 px de alto. Es fácil fallar justo al repartir piezas. | `src/app/pages/producto/producto.page.scss:587` y `:612` | 44 × 44 px; la fila ya tiene espacio |
| 4 | **«Agregar al carrito» queda a 2 589 px**, más de tres pantallas abajo, sin acceso antes. Quien solo quiere una pieza recorre las tallas y las seis filas de reparto. | `src/app/pages/producto/producto.page.html:203` | Botón fijo abajo en celular, o plegar el reparto cuando hay una sola pieza |
| 5 | **Los filtros se quedan cortos.** Miden 38 px de alto, solo se ven tres completos de siete, y el número de prendas tiene contraste 3.45:1 (mínimo 4.5:1). Si el filtro activo queda fuera de la vista, buscar «no encuentra» sin decir que solo miró en esa categoría. | `src/app/pages/catalogo/catalogo.page.scss:124` y `:130`, `src/app/pages/catalogo/catalogo.page.html` (`.vacio`) | 44 px, número más oscuro y nombrar la categoría en el mensaje sin resultados |

**Lo que está bien:** no hay desplazamiento horizontal en ninguna de las tres páginas, el texto principal cumple contraste, el formulario conserva lo escrito tras un error del servidor y el carrito no se vacía.

**Aparte, no es de diseño:** la página promete en varios lugares que el cliente recibe copia por correo, pero `CotizacionCorreoService.enviar` solo escribe al equipo de servicio.
