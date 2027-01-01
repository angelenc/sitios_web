# Reporte: «Anatomía de una camisa»

Para: dueño de Camisería Uni +
Qué es: un apartado nuevo al final de la página, después de Preguntas frecuentes, con un enlace en el pie de página.

## Qué hicimos

Tomamos la idea de la visualización «Anatomy of a watch» (un reloj que se desarma al bajar la página) y la adaptamos a camisas: cómo se arma una camisa, de qué tela está hecha y cómo se borda.

El apartado tiene 7 capítulos:

1. La prenda
2. Las piezas
3. El cuello
4. La tela
5. Tres telas
6. El bordado
7. Lista para usarse

![Las piezas](anatomia-piezas.png)

## Cómo se usa

- **Al bajar la página**, la camisa se desarma en piezas. El texto avanza y la figura queda fija a un lado.
- **Las palabras resaltadas** del texto (por ejemplo «espalda», «puños» o «trama») encienden su pieza en la figura y apagan las demás.
- **Las etiquetas con línea** señalan cada parte. Las **notas emergentes** dan un dato extra al pasar el ratón o al tocar.
- **En la figura** puedes girar la camisa arrastrando, y acercarla con la rueda del ratón (con Ctrl), con los botones + y − o con el teclado.
- **En el capítulo del bordado** hay un botón «Mantén para bordar». Al mantenerlo, la aguja cose el logo y el porcentaje sube. Es el equivalente de dar cuerda al reloj.
- **En el capítulo de las tres telas** hay un selector: Oxford, Piqué o Dry fit. Cada una se ve ampliada en la figura.
- **En el índice lateral** (la línea de rayitas a la izquierda, solo en computadora), al pasar el cursor crece la rayita más cercana y aparece el nombre del capítulo.

La prenda es un **diseño ilustrativo** inspirado en la Camisa Vermun, generado por completo en 3D, y el apartado lo aclara. No se usó ninguna imagen de la referencia.

## Quién lo hizo

- **Líder (Opus):** diseño, recorte de las piezas, motor 3D, tejidos y puntadas, y revisión final.
- **Sonnet:** los textos, el scroll, las etiquetas, los controles, la versión de celular y las pruebas.
- **Haiku:** este reporte.

Tras la revisión se corrigió: un puño que salía cortado y la pastilla de controles que tapaba la camisa; etiquetas que se cruzaban; el bordado del pecho, ahora más grande; y en celular, el espacio vacío entre textos, las etiquetas que salían desplazadas y la pastilla, que ya solo aparece cuando hace falta.

## Cambios de la segunda versión

- **Prenda nueva:** la Polo Mariner sustituye a la Camisa Elegant. Los textos y la tela protagonista cambiaron a piqué.
- **Tipografía por temas:** cada capítulo lleva tema, título grande, frase de entrada y detalle, con las letras muy juntas.
- **Tirón al bajar:** estaba entre el inicio y las primeras tarjetas, no en este apartado. La suma de pausas de la primera bajada pasó de unos 1,85 segundos a cerca de 1. En «Cómo cotizar» y la cinta de materiales casi desapareció.

## Cambios de la tercera versión

- **Prenda cerrada:** hombros, mangas, costados, cuello y ruedo ya no tienen huecos. Cada pieza es un sólido con grosor.
- **Diseño minimalista:** azul pavo `#1e5266`, crudo `#efe6d8` y una sola franja terracota `#bf6b4a`. Espalda lisa.
- **Tela:** acabado mate, pliegues de caída y piqué que solo se nota al acercarse.
- **Giro libre:** ya se puede ver por detrás.

## Cambios de la cuarta versión

![Verificación](verificacion-camisa.png)

- **De polo a camisa:** manga larga, cuello con pie y dos puntas, canesú, tapeta completa, puños con botón y ruedo curvo.
- **Un solo color:** azul oxford `#6e88b5` con botones nácar `#dce2ea`. Sin franjas.
- **Tela:** Oxford mate; la trama se ve al acercarse y desaparece de lejos.
- **Textos:** pasan de playera polo a camisa, y el botón final lleva a la Camisa Vermun. El piqué sigue en «Tres telas».

## Qué se comprobó

Las cifras de esta lista son de las versiones anteriores. El resultado de la cuarta está en `PROGRESO.md`.

- 8 de 8 pruebas del apartado (escritorio y celular) pasaron.
- 11 de 11 pruebas unitarias pasaron.
- El proyecto compila sin errores.
- En esta computadora (AMD Radeon) la animación corre a una mediana de 60 cuadros por segundo con pantalla de 1440 × 900.
- No hay desborde horizontal en pantallas de 360 px.
- Si el navegador no soporta WebGL (la tecnología 3D), se ve la foto con todo el texto.
- El código del apartado pesa unos 21 kB comprimido y la imagen de respaldo unos 15 kB. Se descargan al llegar al apartado o cuando el navegador está libre. No se agregó ninguna librería nueva.
- Tras el cambio de prenda se repitieron las pruebas del apartado y de las secciones tocadas: 25 pasaron y 1 se omite a propósito en celular o escritorio.

## Lo que no se comprobó

- No se probó en un celular real; solo en un celular simulado en la computadora.
- No se probó con lector de pantalla.
- No se corrió la batería completa de pruebas, que necesita el servidor.

## Pendientes

- La primera vez que alguien baja del inicio a las primeras tarjetas aún hay pausas cortas. Se redujeron a casi la mitad (ver «Cambios de la segunda versión»).
- Nada está publicado ni guardado en git (sin commit).

## Archivos

| Ruta | Para qué sirve |
|---|---|
| `src/app/components/anatomia/anatomia.component.ts` | Lógica del apartado: scroll, etiquetas, notas, giro, zoom y bordado. |
| `src/app/components/anatomia/anatomia.component.html` | Textos y estructura de los 7 capítulos. |
| `src/app/components/anatomia/anatomia.component.scss` | Estilos y disposición en pantalla. |
| `src/app/components/anatomia/escena.ts` | Crea la escena 3D de la camisa. |
| `src/app/components/anatomia/escena.tipos.ts` | Tipos y listas compartidas (capítulos, telas, partes). |
| `src/app/components/anatomia/sombreadores.ts` | Efectos de luz y de material de la figura. |
| `src/app/components/anatomia/puntadas.ts` | Puntadas del bordado. |
| `src/app/components/anatomia/puntadas.spec.ts` | Pruebas unitarias de las puntadas. |
| `src/app/components/anatomia/prenda.ts` | Forma de la camisa: piezas, pliegues, grosor y costuras. |
| `src/app/components/anatomia/prenda.spec.ts` | Pruebas de que la prenda no tiene huecos. |
| `public/anatomia/camisa.webp` | Imagen que se ve si el navegador no tiene 3D. |
| `docs/reportes/anatomia-piezas.png` | Imagen de este reporte. |

## Cómo cambiarlo

- **Textos:** están en `anatomia.component.html`. Cambia la frase entre las etiquetas y se verá en la página.
- **Posición de las etiquetas:** está en la constante `ETIQUETAS` de `anatomia.component.ts`. Cada línea tiene el nombre, la pieza y las coordenadas x, y (en porcentaje). Para mover una etiqueta, cambia esos dos números.

Si algo no se ve bien, avísale a quien administre la página con el nombre del capítulo y lo que notaste.
