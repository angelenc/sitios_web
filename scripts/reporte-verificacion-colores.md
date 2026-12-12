# Auditoría de colores: 17 playeras polo × 6 colores

Fecha: 2026-12-12. Corrida con Playwright (Chromium) sobre la app real (`ng serve`), con el mismo código que pinta la página (`window.verificarColores.verificarPixeles()`).

**Resultado: 3084 comprobaciones, 0 fallas.**

## Qué se verifica

- **Silueta:** ningún píxel visible de la prenda queda fuera de una zona.
- **Islas:** ningún pedazo de pieza conservada (≤ 20 px) queda suelto dentro de la tela que se pinta (motas del color viejo).
- **Sin rellenar:** ningún píxel de tela que se pinta queda igual que en la foto, incluidos bordes y costuras (tolerancia 0.02 %).
- **Colores limpios (zonas pintadas):** cada píxel tiene el tono del color elegido y no el del color anterior ni el original (cromaticidad ±0.05; máx. 0.2 % por zona). Se prueban los 7 estados (original + 6 colores) en todos los sentidos.
- **Piezas conservadas (detalles, botones de contraste, parches):** quedan iguales a la foto (±14 por canal) y sin tela del tono base sin pintar.
- **Tinta limpia (logos legibles):** el filo de cada logo es la mezcla tinta + tela nueva, no tinta + tela vieja (≤ 2 % de halo), y la tinta contrasta con la tela nueva (contraste WCAG ≥ 1.8 en ≥ 85 % de la tinta; el texto bordado fino se lleva a 4.5:1).
- **Mangas:** mismo tono medio que el cuerpo.

Además: transiciones de color en la página (558/558 correctas), pruebas de punta a punta en escritorio y móvil (32/32) y pruebas unitarias del contraste de logos (5/5).

## Resultado por camisa

| Camisa | silueta | islas | sin rellenar | cuello | cuerpo | mangas | detalles | logos | interior | logos legibles |
|---|---|---|---|---|---|---|---|---|---|---|
| Trimen | OK (1/1) | OK (1/1) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) |
| Versa | OK (1/1) | OK (1/1) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | — | OK (25/25) | — | — |
| Clintec | OK (1/1) | OK (1/1) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | — | OK (25/25) | OK (25/25) |
| Subem | OK (1/1) | OK (1/1) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | — | — |
| Activ | OK (1/1) | OK (1/1) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | — | OK (25/25) |
| Just | OK (1/1) | OK (1/1) | OK (36/36) | OK (36/36) | OK (36/36) | OK (36/36) | OK (36/36) | — | — | — |
| Mariner | OK (1/1) | OK (1/1) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | — | OK (25/25) |
| Uros | OK (1/1) | OK (1/1) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | — | OK (25/25) |
| Olimpia | OK (1/1) | OK (1/1) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | — | — | — |
| Comand | OK (1/1) | OK (1/1) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | — | OK (25/25) | — |
| Dualp | OK (1/1) | OK (1/1) | OK (36/36) | OK (36/36) | OK (36/36) | OK (36/36) | OK (36/36) | OK (36/36) | — | — |
| Rectum | OK (1/1) | OK (1/1) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | — | OK (25/25) |
| Jobs | OK (1/1) | OK (1/1) | OK (36/36) | OK (36/36) | OK (36/36) | OK (36/36) | OK (36/36) | OK (36/36) | OK (36/36) | OK (36/36) |
| Storm | OK (1/1) | OK (1/1) | OK (36/36) | — | OK (36/36) | OK (36/36) | OK (36/36) | OK (36/36) | OK (36/36) | — |
| Ardey | OK (1/1) | OK (1/1) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | — | — | OK (25/25) |
| Payis | OK (1/1) | OK (1/1) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | — | OK (25/25) |
| Stuk | OK (1/1) | OK (1/1) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | OK (25/25) | — |

«—» = la camisa no tiene esa zona (o no tiene logos sobre tela que se pinta).

## Correcciones de esta entrega

- **Uros:** el vivo azul junto a los botones se pinta con el color elegido; ya no quedan líneas azules en la tapeta.
- **Jobs:** el borde del maniquí era una recta que dejaba cuello sin pintar y piedra pintada; ahora sigue la curva real. La punta del vivo rojo ya no arrastra halo gris ni puntos.
- **Ardey (logo izquierdo «Center Toluca»):** el texto bordado fino se lleva a su color puro, con más cuerpo y contraste de texto pequeño: se lee en todos los colores.
- **Todas:** se eliminaron las islas de color viejo (Clintec, Rectum, Activ, Olimpia, Trimen, Payis, Subem, Mariner) y los píxeles de tela sin pintar en las fronteras con piezas del mismo tono (Trimen, Comand, Uros, Just).
- **Cuellos (todas):** el borde contra el cuello de piedra del maniquí y contra cuellos y tapetas de otro color sigue la forma real, sin flecos de la tela vieja ni escalones (Dualp, Jobs, Rectum, Ardey, Storm, Clintec, Subem, Stuk). La piedra en sombra bajo la barbilla ya no se oscurece como mancha.
