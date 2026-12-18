# Auditoría de telas y quitar maniquí · 2026-12-17

> **Actualización:** el maniquí se probó quitar y luego se **volvió a poner** por decisión del usuario. Las láminas «DESPUÉS» muestran la prueba sin maniquí; el estado actual del proyecto es el de las filas «ANTES». Las correcciones de máscaras (Taurus, Elegant, Vermun) y de recortes siguen aplicadas.

Alcance: las 25 prendas del catálogo web (17 polos, 4 camisas Oxford, 4 de equipo alimenticio). Cada prenda se revisó
una por una, en «Predeterminado» y en 3 colores (Azul, Rojo y Verde; si falta alguno, Naranja o Amarillo).
Evidencia: una lámina por prenda en esta carpeta (`<slug>.png`): fila de arriba = ANTES (con maniquí), fila de abajo =
DESPUÉS (solo la prenda), mismos colores. Se generan con `scripts/capturar-prendas.mjs`.

## Qué se hizo con el maniquí
- La vista previa (el recorte `.webp`) es lo único que ve el cliente. Las 12 prendas siguientes **nunca tuvieron maniquí**
  en el recorte (ya eran solo prenda): Trimen, Versa, Clintec, Subem, Activ, Just, Mariner, Uros, Olimpia, Comand, Payis y Stuk.
- Las **13 con maniquí (la espuma del cuello)** se corrigieron con `scripts/quitar_maniqui.py`: Dualp, Rectum, Jobs, Storm, Ardey,
  Baki, Premon, Service, Simter, Taurus, Elegant, Imperial y Vermun. El script vuelve transparente la zona 7 del mapa de cada
  prenda (más 1 px de filo y un borde suave), alisa el corte y quita motas sueltas. El PNG fuente y los mapas no se tocan.
- Ninguna prenda trae brazos de maniquí. Lo que parece «brazos» en Premon, Service y Simter son las mangas de la camisa de
  lunares que forma parte de la prenda del catálogo: se conservan.

## Defectos encontrados y corregidos
| Prenda | Defecto | Corrección |
|---|---|---|
| Jobs, Storm, Ardey, Dualp | El mapa no marcó toda la espuma: tira color arena pegada al cuello (y un trozo bajo el cuello de Dualp). | Cajas de residuo por color solo en esa zona (`RESIDUOS` en `quitar_maniqui.py`). Primero lo probé por color en toda la prenda y se comía el blanco de Dualp, Taurus, Imperial y Premon: se descartó. |
| Taurus | El polígono del maniquí cortaba la pestaña del cuello (diagonal). | Polígono nuevo que sigue el borde de la pestaña. Se vio al comparar antes/después. |
| Elegant | Las sombras rojizas del cuello se tomaban como «detalle» y la espuma sombreada como tela (no se pintaba). | Detalle = solo el marino; la espuma = lo que no es rojo. |
| Vermun | El detalle del cuello incluía la tela azul en sombra del hombro (quedaba gris al cambiar de color). | Detalle = solo el marino del cuello (luz < 0,22) con borde liso. |
| Taurus, Elegant | Restos de fondo (lila/azul y una tira clara) entre manga y cuerpo. | `QUITAR_AZULADO` en `recortar_camisas.py`. |

## Auditoría final (por prenda)
Método: `node scripts/auditar-prendas.mjs` (3 943 comprobaciones de píxel: silueta, islas, tela sin rellenar, cada zona en cada
cambio de color, logos legibles) + revisión a ojo de las láminas + recorrido de cada prenda en 3 colores.

| Prenda | Maniquí | Tela sin pintar | Resultado |
|---|---|---|---|
| Polos Trimen, Versa, Clintec, Subem, Activ, Just, Mariner, Uros, Olimpia, Comand, Payis, Stuk | no tenían | 0 | OK |
| Polo Dualp, Rectum, Jobs, Storm, Ardey | quitado | 0 | OK (Jobs: queda la punta del cuello izquierdo con un pequeño quiebre, es el borde real de la espuma) |
| Filipina Baki, Delantal Premon, Mandil Service, Mandil Simter | quitado | 0 | OK |
| Camisa Taurus, Imperial, Vermun | quitado | 0 | OK |
| Camisa Elegant | quitado | **275 px marcados en Elegant → Rojo (0,07 % de la tela, límite 0,02 %)** | Falso positivo: son el fondo casi negro de los pliegues del cuello; en rojo siguen siendo casi negros, igual que en la foto, y la forma se conserva (comparado píxel a píxel y a ojo). Se deja constancia, no se «corrigió». |

## Pendiente o no verificado (no se presenta como terminado)
- **Solo se revisó el frente.** El catálogo trae una foto por prenda; no existen espalda, costuras traseras ni interior, así que eso no se pudo revisar.
- **Auditoría estricta de ΔE (límite 3): 113 fallas**, todas en los 17 polos (cuello y mangas sobre todo: el tono plano del color nuevo contra el tono con luz de la foto). Ya eran así antes de este trabajo (PROGRESO.md dice «113 veces; no es la oficial»); no son tela sin pintar y no se tocaron.
- Hay prendas donde una pieza se conserva a propósito (por ejemplo la parte negra de Dualp, el chaleco gris del Service, vivos y botones): se revisó que no cambie, no que cambie.
- Las fotos originales del catálogo (`public/polos/`, `camisas/`, `alimenticio/`) siguen con maniquí y fondo: la página ya no las muestra (solo son respaldo si una prenda no tuviera recorte) pero la tabla `imagen` de Neon las marca como imagen por defecto de cada prenda.
- Dualp, Jobs, Taurus e Imperial: filo del cuello revisado a ojo con zoom; sin zoom a cada color.
