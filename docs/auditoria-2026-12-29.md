# Auditoría general de Uni + (2026-12-29)

Cómo leer las etiquetas: **medido** = salió de un programa que se puede repetir; **observado** = lo vi en capturas; **supuesto** = deducción no comprobada.

## 0) Actualización: colores corregidos (después de la auditoría)

El líder corrigió la causa principal en `colorear.ts`. Las secciones siguientes describen el estado **anterior** a este arreglo.

- La sombra lateral de la foto pesa menos (`VOLUMEN` de 0,6 a 0,15) y el brillo que ya no cabe en un color vivo se va un poco hacia blanco en vez de recortarse (`BRILLO`, `TOPE_BRILLO`). En negro no se aplica.
- Medido en Amarillo en las 28: la diferencia de claridad entre el lado izquierdo y el derecho bajó en todas, en general a un tercio (service 76,5 a 27,1; premon 57,2 a 19,9; activ 47,3 a 16,1; clintec 35,7 a 13,0; mariner 44,9 a 16,2). Parte de lo que queda es la sombra real de la prenda.
- El color de la tela sigue siendo el elegido: el desvío quedó igual o cambió como mucho 2 puntos de 255.
- Observado en las 28, en láminas de antes y después: sin corte vertical, sin nubes en Gerou y sin parches en Baki y Mariner.
- **Sigue pendiente:** logos de taurus, ardey, gerou y baki; vivo blanco entrecortado de activ; bordes de jobs, just, imperial y storm; grano leve en moun. Necesitan retocar máscaras o mejores fotos.

![Las 28 en amarillo: a la izquierda antes, a la derecha después](auditoria/colores-antes-despues.jpg)

## 1) Resumen

- **Las prendas no están limpias.** 7 tienen defectos altos, 12 medios y 9 bajos. El más visible: la tela parece partida en dos, un lado con sombras y pliegues y el otro liso (observado y medido).
- **Causa principal:** al pintar, la luz tiene un techo. En colores vivos (sobre todo Amarillo) la mitad iluminada queda en color plano y solo la mitad en sombra conserva pliegues. No se corrigió: está en un archivo reservado al líder. Hay un arreglo probado en 5 prendas (ver sección 7).
- **Carga:** la página saltaba mientras cargaba (CLS hasta 0,78; lo recomendable es menos de 0,1). Ahora queda entre 0,001 y 0,06 (medido).
- **Señales de espera:** ahora hay aro al arrancar, silueta mientras llega cada prenda y aro fijo sobre la prenda mientras se calcula un color.
- Los colores terminan siempre en el marcado, aun con 20 toques rápidos (medido en 5 prendas, 3 rondas cada una).
- `npm audit`: 0 vulnerabilidades. La última compilación terminó sin avisos (una intermedia, con cambios ajenos en curso en el catálogo, avisó que `catalogo.page.scss` pasaba el presupuesto por 15 bytes). Pruebas: 123 pasan, 3 omitidas, 12 fallan por falta de backend (cotización y panel del equipo).

## 2) Las 28 prendas

Se miró una lámina por prenda con el original y todos sus colores; las dudas se ampliaron. "Plano" = diferencia, en puntos porcentuales, entre la mitad izquierda y derecha en la proporción de tela que queda en color liso, medida en Amarillo (mientras más alto, más partida se ve). No mide manchas ni logos. El predeterminado es la foto original en las 28 (medido).

| Prenda | Colores (con Predeterminado) | Resultado | Defecto | Plano | Gravedad |
|---|---|---|---|---|---|
| mandil-service | 6 | Falla | Falda partida por una línea vertical; lado derecho sin pliegues | 93 | Alta |
| delantal-premon | 6 | Falla | Delantal partido al centro; se pierde el detalle del bolsillo | 88 | Alta |
| polo-clintec | 6 | Falla | Cuerpo partido con corte recto, en todos los colores | 76 | Alta |
| polo-activ | 6 | Falla | Borde duro vertical; vivo blanco de la manga derecha entrecortado | 75 | Alta |
| polo-mariner | 6 | Falla | Manchas oscuras en el lado izquierdo y cuello | 61 | Alta |
| filipina-baki | 6 | Falla | Parches de sombra, amarillo se ve oliva, logo poco legible, cerco naranja en botones | 16 | Alta |
| gorra-gerou | 6 | Falla | Nube oscura grande en copa y visera; costuras perdidas | 4 | Alta |
| mandil-simter | 6 | Regular | Sombreado a parches, manchas grises ya conocidas | 78 | Media |
| polo-rectum | 6 | Regular | Sombras con grano y transiciones sucias | 67 | Media |
| polo-just | 7 | Regular | Borde dentado en la costura diagonal con punta de color fuera | 59 | Media |
| polo-payis | 6 | Regular | Borde de sombra duro, punto oscuro | 52 | Media |
| polo-uros | 6 | Regular | Parche claro/oscuro en el pecho | 47 | Media |
| polo-subem | 6 | Regular | Bordes moteados en hombros, mangas y costados | 36 | Media |
| polo-jobs | 7 | Regular | Color que se sale junto al cuello del maniquí; logo cortado | 34 | Media |
| camisa-imperial | 6 | Regular | Panel partido claro/oscuro; restos de color junto al cuello | 33 | Media |
| polo-ardey | 6 | Regular | Texto "Audi Center Toluca" roto | 31 | Media |
| camisa-taurus | 7 | Regular | Logo con bloques y halo en azul, verde, rojo y negro | 3 | Media |
| gorra-moun | 7 | Regular | Corte entre frente plano y lado con trama | 4 | Media |
| gorra-albein | 7 | Regular | La "S" queda cortada por el borde (ya documentado como intencional); contorno tipo calcomanía | 2 | Media |
| polo-versa | 6 | Aceptable | Borde de sombra leve | 43 | Baja |
| polo-storm | 7 | Aceptable | Filo amarillento en bordes | 43 | Baja |
| polo-trimen | 6 | Aceptable | Motas en la unión de manga | 37 | Baja |
| polo-stuk | 6 | Aceptable | Borde de sombra leve en amarillo | 37 | Baja |
| polo-olimpia | 6 | Aceptable | Borde de sombra leve | 36 | Baja |
| polo-comand | 6 | Aceptable | Puntos oscuros en la tapeta | 27 | Baja |
| polo-dualp | 7 | Aceptable | Sin defecto claro | 26 | Baja |
| camisa-elegant | 7 | Aceptable | Halo rojizo fino en cuello; 276 px sin pintar en Rojo (ya conocido) | 12 | Baja |
| camisa-vermun | 7 | Aceptable | Letra pequeña del logo pierde nitidez | 5 | Baja |

### Causas y arreglos propuestos (no aplicados)

| Defecto | Prendas | Causa en el código | Propuesta |
|---|---|---|---|
| Tela partida o plana de un lado | service, premon, clintec, activ, simter, y en menor grado muchas | `colorear.ts`: `pintarPixeles` (desde línea 705) recorta el brillo en `tope = min(1.3, 255/canal máximo)`; la luz amplia viene de `medirLuzDePixeles` (`VOLUMEN = 0.6`, líneas 569-606) y `centrarVolumen` / `centrarPorZona` | Bajar `VOLUMEN` a 0,25 y sustituir el recorte por una curva suave cerca del tope. Probado en clintec, activ, baki, service y premon (imagen abajo) |
| Manchas y nubes | mariner, gerou, rectum, baki, uros | La misma luz amplia toma sombras de la foto como volumen (supuesto) | Mismo cambio; después revisar estas cinco |
| Grano y bordes moteados | subem, rectum, moun | Relieve fino amplificado (`INTENSIDAD_PLIEGUE`, `limitarTextura`) (supuesto) | Probar un `TOPE_TEXTURA` menor solo en estas |
| Logos | taurus, ardey, baki, vermun | `logos.ts` (`medirLogos`): conserva fondo de tela vieja entre letras (supuesto); fotos con logo muy pequeño | Revisar la máscara de logo de taurus; para el resto, fotos con más resolución |
| Color fuera de la prenda o bordes dentados | jobs, just, imperial, storm, elegant | Máscaras en `public/*-mascaras/` | Retocar la máscara en el borde señalado |

La herramienta del proyecto (`verificarColores`) **no detecta el corte**. Sí reporta: 6 filas de Elegant (276 px sin pintar), 6 de Albein (113 px) y 112 filas de "color plano" en que una zona (sobre todo cuellos) queda más oscura que la muestra elegida (Trimen, Versa, Clintec, Activ, Just, Mariner).

![Actual, sin recorte y con menos volumen](auditoria/arreglo-propuesto.jpg)
![Defectos ampliados](auditoria/defectos-ampliados.jpg)
![Logos](auditoria/logos.jpg)
![Bordes](auditoria/bordes.jpg)

Láminas de las cuatro peores: [clintec](auditoria/lamina-polo-clintec.jpg), [service](auditoria/lamina-mandil-service.jpg), [premon](auditoria/lamina-delantal-premon.jpg), [baki](auditoria/lamina-filipina-baki.jpg).

## 3) Carga y velocidad (antes / después)

Versión compilada, Edge sin ventana con GPU, mediana de 3 repeticiones (medido). "Lento" = procesador 4 veces más lento.

| Medida | 1366 antes | 1366 después | 390 antes | 390 después |
|---|---|---|---|---|
| Aparece lo principal (LCP) | 0,39 s | 0,25 s | 0,26 s | 0,31 s |
| LCP, lento | 1,17 s | 1,50 s | 1,50 s | 1,47 s |
| Saltos de página (CLS) | 0,78 | 0,041 | 0,10 | 0,005 |
| CLS, lento | 0,54 | 0,061 | 0,68 | 0,002 |
| CLS de la bienvenida | 0,50 | 0,001 | 0,05 | 0 |
| Primer color | 0,24 s | 0,19 s | 0,20 s | 0,20 s |
| Primer color, lento | 1,14 s | 1,15 s | 0,78 s | 1,06 s |
| Abrir ficha, lento | 0,49 s | 0,56 s | 0,52 s | 0,52 s |
| Abrir ventana de bienvenida, lento | 0,90 s | 0,77 s | 0,73 s | 0,67 s |

- Fluidez (cuadros por segundo, pantalla de 60 Hz): desplazar, filtrar y buscar van a 57-60 sin lentitud; en modo lento bajan a 39-52 al desplazarse. Las esperas añadidas no cambian esto de forma apreciable: comparación directa al desplazarse en modo lento, 218 cuadros perdidos antes y 229 después (+5 %).
- Las diferencias de décimas en LCP están dentro de lo que varía una medida a otra (supuesto).
- **Retroceso encontrado y corregido:** la primera versión del aro de espera giraba y, en modo lento, sumaba unos 0,45 s al primer color (7 repeticiones alternadas: girando 1,27 s, fijo 0,82 s, sin aro 0,78 s). Quedó fijo. La fila "Primer color" de la tabla se midió con el aro giratorio. La tabla no se repitió completa con el aro fijo.
- Parte de estas pruebas coincidió con otras compilaciones en la misma máquina (19:54 a 20:02). Las comparaciones alternadas reparten ese ruido por igual; los valores sueltos de ese rato no se usan.
- **Peso inicial:** unos 390 kB transferidos; de imágenes, 47 kB (1 prenda y su máscara). No se descargan prendas que no se ven al abrir.
- **Bloqueos largos que quedan** (modo lento): arranque de la bienvenida ~0,7 s; pintar el color en el hilo principal ~0,45 s (`colorear.ts`, `pintarPixeles` + `toBlob`); en la ficha, preparar los demás colores ~0,3-0,4 s (`precargarVariantes`).
- En las pruebas sin ventana con procesador lento, el navegador se cerró dos veces al reutilizarlo para muchos recorridos seguidos, con la versión de antes y la de después. Con un navegador nuevo por recorrido no ocurrió. No se investigó.

Antes y después con red lenta:

![Antes](auditoria/carga-antes.jpg)
![Después](auditoria/carga-despues.jpg)

## 4) Página en general

Recorrido en 1366, 920 y 390 de ancho: portada, bienvenida y sus cuatro ventanas, fichas, carrito, Clientes, equipo (solo entrada) y rutas inexistentes (medido).

**Bien:** sin desbordes horizontales, sin imágenes sin texto alternativo, sin botones sin nombre, sin anclas rotas, sin errores de programa. El teclado recorre en orden y con contorno visible; Escape cierra cada ventana y devuelve el foco. Sin backend se muestra "No hay conexión con el servidor" en cotizar, Clientes y equipo. Los datos inválidos se avisan; las piezas se limitan de 1 a 1000. El único error de consola es la conexión al backend apagado.

**Por corregir (decisión del negocio o de diseño, no se tocó):**

- "28 modelos de polo", "Ver los 28 modelos" bajo "Playeras polo" y el pie "Playeras polo en piqué y dry fit": solo 17 de las 28 son polos.
- "Todas las tallas en todos los modelos" y 18 tallas de camisa en las gorras.
- "1 bordado incluido en cada playera" aparece también en gorras, mandiles y filipina.
- El dato `material` dice "Tela Pique" sin acento y el resto de la página "Piqué" (no se cambió: puede coincidir con la base de datos).
- Elegir un color en la tarjeta no lo conserva al abrir la ficha.
- Una dirección inexistente lleva al catálogo sin avisar; una prenda inexistente no tiene título propio ni encabezado.
- Contraste del pie ("Equipo" y la línea legal): 4,38 a 1; se recomienda 4,5.
- Enlaces de texto de 22-23 px de alto (se recomienda 24).
- Al pasar del catálogo a otra página con red lenta no hay señal durante 1-2 s.

## 5) Qué se hizo

- `prenda-recortada.component.ts`: silueta mientras llega la foto, aro mientras se calcula el color, `aria-busy`; esperan 150 ms para no parpadear y quedan quietos con "reducir movimiento".
- `styles.scss`: el contenido mide al menos una pantalla (el pie ya no salta) y aro mientras arranca la aplicación.
- `escribir.component.ts`: el titular reserva su espacio desde el principio.
- `catalogo.page.scss`: la prenda destacada reserva su ancho.
- `tests/flujo.spec.ts`: una prueba de la espera (pasa en escritorio y móvil).
- Nota en `PROGRESO.md` y este informe.

## 6) Qué no se hizo y por qué

- **Cambios del líder durante la auditoría** (animaciones en el armazón, carrito, ficha y mis cotizaciones): no se revisaron ni entran en las medidas ni en la corrida completa de pruebas.
- **Colores, máscaras y bienvenida:** reservados; solo diagnóstico.
- **Textos, diseño y datos:** son decisiones del negocio.
- **Indicador al cambiar de página:** requiere tocar el armazón de la aplicación; queda propuesto.
- **Sin comprobar:** envío real de cotizaciones y panel del equipo (no se arrancó el backend), teléfonos reales, Safari y Firefox, pantallas de 120 Hz, lector de pantalla. El contraste automático solo cubre textos sobre fondo liso.

## 7) Qué falta, por prioridad

1. **Alta:** arreglar la luz en `colorear.ts` (volumen 0,25 y curva suave) y volver a mirar las 28. Ganancia: desaparece el corte en las 5 probadas; a cambio la prenda se ve con algo menos de volumen.
2. **Alta:** revisar gerou, mariner y baki, y el logo de taurus.
3. **Media:** añadir a `verificarColores` una medida del corte para que no vuelva.
4. **Media:** retocar máscaras de jobs, just, imperial y storm.
5. **Media:** pasar el pintado del color al segundo hilo (worker). Ganancia estimada, no medida: hasta ~0,4 s menos de bloqueo en equipos lentos.
6. **Media:** corregir las frases de "28 polos", tallas de gorras y "playera".
7. **Baja:** indicador al cambiar de página, contraste del pie, página de "no encontrado", conservar el color al abrir la ficha.
