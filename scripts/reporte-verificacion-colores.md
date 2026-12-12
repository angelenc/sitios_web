# Verificación de manchas: 17 camisas × 6 colores

Fecha: 2026-12-09. Corrida con Playwright (Chromium) sobre la app real (`ng serve`), con el mismo código que pinta la página.

## Zonas y colores por variante

Cada camisa tiene un mapa de zonas (`public/polos-mascaras/<clave>.png`) y sus capas en `src/app/data/productos.data.ts`:

- **cuello** (con tapeta), **cuerpo** (frente, costados y bajo la axila), **mangas** (con dobladillos y puños) e **interior** del cuello: toman el color elegido.
- **detalles** (franjas, rayas, cuellos o mangas de otro tono) y **logos** (logotipos, etiquetas y botones): conservan su color. El fondo de los logos que tenía el tono de la camisa se pinta, así el logo queda limpio sobre el color nuevo.
- Excepciones pedidas: **Just** conserva cuello y tapeta (solo cambia el panel de abajo de la diagonal); **Olimpia** conserva el interior del cuello.

## Cómo se mide

- **Pares probados:** 7 estados (foto original + Azul, Naranja, Amarillo, Verde, Rojo, Negro). Para cada color nuevo se prueban los 6 estados anteriores: 36 pares por zona y camisa, en ambos sentidos.
- **Zonas pintadas:** un píxel es mancha si su cromaticidad (r/(r+g+b), g/(r+g+b)) se aleja más de **0.05** del color nuevo y queda más cerca del color anterior o del color original de la foto en ese píxel. Los píxeles casi negros (r+g+b < 24) no se juzgan por tono. Las mangas además deben tener el mismo tono medio que el cuerpo (diferencia ≤ 0.02).
- **Zonas conservadas:** deben quedar iguales a la foto (±14 por canal); el contorno de logos y botones se vuelve a mezclar con el color nuevo a propósito y no cuenta. En *detalles* también cuenta como mancha la tela del tono base sin pintar: grupos de 8 px o más, fuera del filo de 2 px de la silueta (margen de luz 0.04 en telas neutras, 0.1 en telas de color).
- **Silueta:** ningún píxel visible del recorte puede quedar fuera de una zona.
- **Resultado OK:** ≤ 0.2 % de píxeles con mancha en la zona.

## Resultado por camisa y zona

| Camisa | Zona | Color anterior → nuevo | Resultado | Píxeles con mancha (máx.) |
|---|---|---|---|---|
| Trimen | silueta | — (mapa) | OK (1/1) | 0.000 % |
| Trimen | cuello | los 36 pares | OK (36/36) | 0.000 % |
| Trimen | cuerpo | los 36 pares | OK (36/36) | 0.000 % |
| Trimen | mangas | los 36 pares | OK (36/36) | 0.000 % |
| Trimen | detalles | los 36 pares | OK (36/36) | 0.000 % |
| Trimen | logos | los 36 pares | OK (36/36) | 0.000 % |
| Versa | silueta | — (mapa) | OK (1/1) | 0.000 % |
| Versa | cuello | los 36 pares | OK (36/36) | 0.000 % |
| Versa | cuerpo | los 36 pares | OK (36/36) | 0.000 % |
| Versa | mangas | los 36 pares | OK (36/36) | 0.000 % |
| Versa | logos | los 36 pares | OK (36/36) | 0.000 % |
| Clintec | silueta | — (mapa) | OK (1/1) | 0.000 % |
| Clintec | cuello | los 36 pares | OK (36/36) | 0.000 % |
| Clintec | cuerpo | los 36 pares | OK (36/36) | 0.000 % |
| Clintec | mangas | los 36 pares | OK (36/36) | 0.000 % |
| Clintec | detalles | los 36 pares | OK (36/36) | 0.000 % |
| Clintec | logos | los 36 pares | OK (36/36) | 0.000 % |
| Subem | silueta | — (mapa) | OK (1/1) | 0.000 % |
| Subem | cuello | los 36 pares | OK (36/36) | 0.000 % |
| Subem | cuerpo | los 36 pares | OK (36/36) | 0.000 % |
| Subem | mangas | los 36 pares | OK (36/36) | 0.000 % |
| Subem | detalles | los 36 pares | OK (36/36) | 0.000 % |
| Subem | logos | los 36 pares | OK (36/36) | 0.000 % |
| Activ | silueta | — (mapa) | OK (1/1) | 0.000 % |
| Activ | cuello | los 36 pares | OK (36/36) | 0.000 % |
| Activ | cuerpo | los 36 pares | OK (36/36) | 0.000 % |
| Activ | mangas | los 36 pares | OK (36/36) | 0.000 % |
| Activ | detalles | los 36 pares | OK (36/36) | 0.000 % |
| Activ | logos | los 36 pares | OK (36/36) | 0.000 % |
| Just | silueta | — (mapa) | OK (1/1) | 0.000 % |
| Just | cuello | los 36 pares | OK (36/36) | 0.000 % |
| Just | cuerpo | los 36 pares | OK (36/36) | 0.003 % |
| Just | mangas | los 36 pares | OK (36/36) | 0.010 % |
| Just | detalles | los 36 pares | OK (36/36) | 0.000 % |
| Mariner | silueta | — (mapa) | OK (1/1) | 0.000 % |
| Mariner | cuello | los 36 pares | OK (36/36) | 0.000 % |
| Mariner | cuerpo | los 36 pares | OK (36/36) | 0.000 % |
| Mariner | mangas | los 36 pares | OK (36/36) | 0.000 % |
| Mariner | detalles | los 36 pares | OK (36/36) | 0.000 % |
| Mariner | logos | los 36 pares | OK (36/36) | 0.000 % |
| Uros | silueta | — (mapa) | OK (1/1) | 0.000 % |
| Uros | cuello | los 36 pares | OK (36/36) | 0.000 % |
| Uros | cuerpo | los 36 pares | OK (36/36) | 0.000 % |
| Uros | mangas | los 36 pares | OK (36/36) | 0.000 % |
| Uros | detalles | los 36 pares | OK (36/36) | 0.000 % |
| Olimpia | silueta | — (mapa) | OK (1/1) | 0.000 % |
| Olimpia | cuello | los 36 pares | OK (36/36) | 0.000 % |
| Olimpia | cuerpo | los 36 pares | OK (36/36) | 0.000 % |
| Olimpia | mangas | los 36 pares | OK (36/36) | 0.000 % |
| Olimpia | detalles | los 36 pares | OK (36/36) | 0.000 % |
| Olimpia | interior | los 36 pares | OK (36/36) | 0.000 % |
| Comand | silueta | — (mapa) | OK (1/1) | 0.000 % |
| Comand | cuello | los 36 pares | OK (36/36) | 0.000 % |
| Comand | cuerpo | los 36 pares | OK (36/36) | 0.000 % |
| Comand | mangas | los 36 pares | OK (36/36) | 0.000 % |
| Comand | detalles | los 36 pares | OK (36/36) | 0.000 % |
| Dualp | silueta | — (mapa) | OK (1/1) | 0.000 % |
| Dualp | cuello | los 36 pares | OK (36/36) | 0.000 % |
| Dualp | cuerpo | los 36 pares | OK (36/36) | 0.002 % |
| Dualp | mangas | los 36 pares | OK (36/36) | 0.006 % |
| Dualp | detalles | los 36 pares | OK (36/36) | 0.000 % |
| Dualp | logos | los 36 pares | OK (36/36) | 0.000 % |
| Rectum | silueta | — (mapa) | OK (1/1) | 0.000 % |
| Rectum | cuello | los 36 pares | OK (36/36) | 0.000 % |
| Rectum | cuerpo | los 36 pares | OK (36/36) | 0.000 % |
| Rectum | mangas | los 36 pares | OK (36/36) | 0.000 % |
| Rectum | detalles | los 36 pares | OK (36/36) | 0.000 % |
| Rectum | logos | los 36 pares | OK (36/36) | 0.000 % |
| Jobs | silueta | — (mapa) | OK (1/1) | 0.000 % |
| Jobs | cuello | los 36 pares | OK (36/36) | 0.000 % |
| Jobs | cuerpo | los 36 pares | OK (36/36) | 0.000 % |
| Jobs | mangas | los 36 pares | OK (36/36) | 0.016 % |
| Jobs | detalles | los 36 pares | OK (36/36) | 0.000 % |
| Jobs | logos | los 36 pares | OK (36/36) | 0.000 % |
| Storm | silueta | — (mapa) | OK (1/1) | 0.000 % |
| Storm | cuello | los 36 pares | OK (36/36) | 0.000 % |
| Storm | cuerpo | los 36 pares | OK (36/36) | 0.002 % |
| Storm | mangas | los 36 pares | OK (36/36) | 0.005 % |
| Storm | detalles | los 36 pares | OK (36/36) | 0.000 % |
| Ardey | silueta | — (mapa) | OK (1/1) | 0.000 % |
| Ardey | cuello | los 36 pares | OK (36/36) | 0.018 % |
| Ardey | cuerpo | los 36 pares | OK (36/36) | 0.000 % |
| Ardey | mangas | los 36 pares | OK (36/36) | 0.002 % |
| Ardey | detalles | los 36 pares | OK (36/36) | 0.000 % |
| Ardey | logos | los 36 pares | OK (36/36) | 0.000 % |
| Payis | silueta | — (mapa) | OK (1/1) | 0.000 % |
| Payis | cuello | los 36 pares | OK (36/36) | 0.000 % |
| Payis | cuerpo | los 36 pares | OK (36/36) | 0.001 % |
| Payis | mangas | los 36 pares | OK (36/36) | 0.006 % |
| Payis | detalles | los 36 pares | OK (36/36) | 0.000 % |
| Payis | logos | los 36 pares | OK (36/36) | 0.000 % |
| Stuk | silueta | — (mapa) | OK (1/1) | 0.000 % |
| Stuk | cuello | los 36 pares | OK (36/36) | 0.000 % |
| Stuk | cuerpo | los 36 pares | OK (36/36) | 0.001 % |
| Stuk | mangas | los 36 pares | OK (36/36) | 0.004 % |
| Stuk | detalles | los 36 pares | OK (36/36) | 0.000 % |
| Stuk | logos | los 36 pares | OK (36/36) | 0.000 % |

**Total:** 2,897 filas, 0 fallas.

## Transiciones en la página (botones reales)

Para cada camisa se recorrieron los 42 cambios entre los 7 estados con los botones de color, en todos los órdenes. En cada cambio se comprobó que la imagen visible al terminar es exactamente la variante nueva y que la capa del fundido nunca mostró una imagen a medio cargar.

| Camisa | Cambios | Resultado |
|---|---|---|
| Trimen | 42 | OK (42/42) |
| Versa | 42 | OK (42/42) |
| Clintec | 42 | OK (42/42) |
| Subem | 42 | OK (42/42) |
| Activ | 42 | OK (42/42) |
| Just | 42 | OK (42/42) |
| Mariner | 42 | OK (42/42) |
| Uros | 42 | OK (42/42) |
| Olimpia | 42 | OK (42/42) |
| Comand | 42 | OK (42/42) |
| Dualp | 42 | OK (42/42) |
| Rectum | 42 | OK (42/42) |
| Jobs | 42 | OK (42/42) |
| Storm | 42 | OK (42/42) |
| Ardey | 42 | OK (42/42) |
| Payis | 42 | OK (42/42) |
| Stuk | 42 | OK (42/42) |

**Total:** 714 transiciones, 0 fallas.

## Cómo repetir la prueba

1. `npx ng serve` y abre cualquier página del sitio.
2. En la consola del navegador: `r = await verificarColores.verificarPixeles()` (tabla completa en `r.filas`; fallas en `r.fallas`; resumen en `r.resumen`).
3. En la página de una camisa: `await verificarColores.verificarTransiciones()`.
4. Si se cambia una foto o una regla, regenera los mapas: `python scripts/generar_mascaras.py public <carpeta-temporal>` y copia `<carpeta-temporal>/mascaras/*.png` a `public/polos-mascaras/`.

## Scripts de Playwright (desde `catalogo-camisas`, con `npx ng serve --port 4201` corriendo)

- `node scripts/prueba-playwright.mjs`: corre la prueba de píxeles y las 714 transiciones y guarda el resultado en `prueba-colores.json`.
- `node scripts/barrido-playwright.mjs`: abre cada camisa, pulsa cada color y guarda una captura por variante en `capturas/` para revisarlas a ojo.
