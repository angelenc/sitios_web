# Uni + · Catálogo de camisas — Progreso y notas para retomar

Última actualización: 2026-12-30. Sin claves ni credenciales en este archivo.

## Anatomía de una camisa (2026-12-30)
- Apartado al final del catálogo (`#anatomia`, enlace en el pie). Se descarga y se prepara en segundo plano al cargar el catálogo (`@defer (on idle)`), no al llegar: en la primera visita congelaba la página 4,7 s compilando `TELA_F`. Ahora los efectos se compilan en paralelo y lo demás va por partes (`respiro.ts`); queda lista ~3 s después de cargar. En `TELA_F` no usar `dFdx`/`fwidth` dentro del ciclo: multiplica ese tiempo. Medir siempre con `--disable-gpu-shader-disk-cache`, porque el navegador guarda lo compilado y el problema no se repite. Todo en `components/anatomia/`: `anatomia.component.*` (texto, scroll, etiquetas, controles) y la escena WebGL (`escena.ts`; contrato en `escena.tipos.ts`; respaldo sin WebGL en `public/anatomia/camisa.webp`).
- Las etiquetas sobre las piezas se colocan con la constante `ETIQUETAS` (x, y en % del marco); los nombres de figura, con `FIGURAS`.
- Sin WebGL2, si no llega una imagen o se pierde el contexto, se queda la imagen de respaldo y el texto completo. Si cambia la prenda, hay que volver a sacarla.
- La sección no puede llevar `overflow`, `contain` ni `content-visibility`: rompen la figura fija.
- La prenda es una **playera negra** de cuello redondo en sarga (2026-12-31, a petición del usuario), diseño ilustrativo en 3D y no una foto: las imágenes que mandó son solo referencia (una trae marca de agua de Dreamstime). Se genera en `prenda.ts` (medidas en `MEDIDAS`, 1 px = 1 mm; `prenda.spec.ts` prueba que no tenga huecos). Tonos en `TONOS` y fondo de cada capítulo en `FONDOS` (`escena.ts`); la trama, en `trama` y `sarga` (`sombreadores.ts`). El primer capítulo da la vuelta con el scroll (`vuelta`, `VISTAS`) y tiene botones de vista; en «El bordado» el logo se cose al bajar o con el botón. La tela copia la foto de sarga que mandó el usuario (`lisa` en `sombreadores.ts`) y reacciona como si una mano la tocara (`toque` en `sombreadores.ts`, `moverMano` en `escena.ts`): sola, en un ciclo de 8,4 s (acaricia, pellizca, suelta), o siguiendo el cursor o el dedo; quieta con «reducir movimiento». Las puntadas del pecho usan la misma deformación que la tela (`TOQUE` en `PUNTADA_V`) y cerca del logo la tela se mueve menos (`uCalma`). La banda oscura `.portadilla` (`catalogo.page.html`) separa las preguntas de este apartado. Cuidar el total de triángulos: con 90 mil las pruebas sin tarjeta gráfica se pasaban de tiempo.
- Tipografía por capítulo: `.tema`, título, `.entrada` y detalle (`anatomia.component.scss`), con letras muy juntas (-0,055em en títulos).
- Tirón de la primera bajada (inicio a primeras tarjetas; el apartado no lo causa): la tarjeta gráfica prepara cada tipo de dibujo la primera vez que aparece. Bajó de ~1,85 s sumados a ~1 s quitando el `conic-gradient` de «Ver cómo» y las `mask` de la cinta, y con `in srgb` en los degradados oklch de la vitrina. Lo que queda son los recortes redondeados, los focos y la sombra de las prendas. `content-visibility` no influye (medido). Evitar conic-gradient, mask y degradados oklch sin `in srgb`.
- Pruebas: describe «anatomía de una camisa» en `tests/flujo.spec.ts`.

## 29 prendas nuevas (2026-12-30): 57 de 78 en la página
- **Chamarras y chalecos (15)**: `src/app/data/chamarras.data.ts`, aprobadas. **Equipo de trabajo (14)**: `trabajo.data.ts`, aprobadas en segunda revisión; la bata de cargo conserva una mitad algo distinta (la foto está casi negra de ese lado).
- Cómo agregar más: `docs/inventario/guia-prendas-nuevas.md` (archivos, zonas y reglas), `scripts/recorte_comun.py` y los pares `recortar_*.py` / `generar_mascaras_*.py` de cada sección. Láminas de revisión en `docs/auditoria/nuevas-*.jpg`.
- Las secciones viven en `SECCIONES` (`producto.model.ts`): filtros, grupos y recuentos salen de ahí. A mano solo quedan los textos que las nombran (`app.html`, `franja-datos`, `index.html`).
- Lo que más falló: caja de recorte angosta que rebana una manga (comparar siempre con la página), cierres con rayitas (franja limpia con 2 px de zona 7) y prendas con media foto oscura (esa mitad va en zona 6).
- Los nombres sin modelo en el catálogo son descriptivos («Chaleco de Seguridad Lima», «Bata con Bolsa de Cargo»…). Colores según lo impreso: no todas ofrecen los seis.
- `data.sql` ya trae las 29 (bloque `seed_nuevas`), cotejadas con los datos de la página pero **sin ejecutar en una base**: Windows (Device Guard) empezó a bloquear el `postgres.exe` de las pruebas. **En Neon no están**: hasta agregarlas, cotizarlas da «Producto no existe».
- Decisiones del usuario: todas las prendas incluyen 1 bordado, también Moun y las 5 que el catálogo no lo dice; Ardey lleva 2 y manga larga, y Olimpia es de manga larga, como en el catálogo.

## Carrito, tallas y retoques (2026-12-30)
- **Los datos del cliente y «Cotizar» viven solo en `/carrito`** (decisión del usuario). La ficha arma la prenda y tiene un único botón, «Agregar al carrito». El carrito envía una solicitud por prenda: «Cotizar» (con confirmación previa) o «Levantar pedido». Reemplaza lo que digan las secciones de abajo sobre cotizar desde la ficha.
- **Talla:** número, letra o ambos; basta uno. Viaja como un texto, «32», «M» o «32 / M» (`utils/tallas.ts`, `Pedido.textoTalla`). La letra extra se guarda en `pedido.tamano_id`, columna nueva y opcional que agrega la migración pendiente.
- Máscaras retocadas: `scripts/retocar_bordes.py` (activ, just, jobs, imperial, storm), `scripts/retocar_logos.py` (taurus, gerou, baki) y `scripts/retocar_cuello_elegant.py`. Si se regeneran las máscaras, correrlos después. Láminas en `docs/auditoria/retoque-*.jpg`.
- Quedan: logo de Taurus oscuro en azul, rojo y negro (`tintasPuras` en `logos.ts`, afecta a las 28); Ardey necesita una foto mejor.
- Los textos y las cifras ya no llaman «polo» o «playera» a todo el catálogo.

## Seguridad reforzada (2026-12-30)
- **Las claves ya no están en el proyecto ni en OneDrive:** `C:\Users\<usuario>\.uni-mas\claves.properties` (solo la abre ese usuario de Windows). Plantilla: `backend/config/claves.properties.example`. Falta respaldarla.
- **Cifrado versión 2 programado** (`Cifrador`, `CifradoConverter`, `Cliente.correoIndice`). La base real sigue en versión 1: el servidor **no arranca contra Neon hasta migrar** (una vez, con respaldo: `--app.cifrado.migrar=true`). Todo o nada; se detiene si hay correos repetidos. Ensayada el 2026-12-30 en la rama de Neon `ensayo-cifrado-v2` (base `ensayo`, clientes inventados): 4 de 4 clientes y todos los pedidos conservados, y el servidor funcionó con `uni_app` y sin la clave v1.
- **Regla del usuario (2026-12-30):** la base real se migra solo cuando él lo pida, sin eliminar ni mover tablas.
- Arrancar en local (sin más opciones; no cambia tablas ni carga datos): `java -jar target/catalogo-0.0.1.jar --spring.profiles.active=local`, desde `backend/`.
- Publicar: perfil `prod`. `ComprobarProduccion` impide arrancar sin `verify-full`, con clave del equipo de menos de 16 caracteres, CORS que no sea https exacto, correo de prueba puesto o sin correo de servicio.
- Variables nuevas: `CIFRADO_CLAVES` (`k1:…`), `CIFRADO_ACTIVA`, `CIFRADO_INDICE`; `CIFRADO_CLAVE` solo para migrar. `EJEMPLOS=true` crea los clientes inventados (antes salían solos); lo necesitan las e2e con base vacía.
- El correo exige STARTTLS y comprueba al servidor: con un SMTP de prueba sin TLS hay que poner `spring.mail.properties.mail.smtp.starttls.required=false`.
- También: los intentos de código no se pueden saltar con ráfagas en paralelo, 120 lecturas por minuto por IP, cuerpos sin tamaño → 411, registros sin direcciones, avisos `ALERTA` en el registro y `DELETE /api/clientes/{id}` para cancelar los datos de una persona conservando su pedido.
- `backend/sql/usuario-app.sql`: usuario de la base con permisos mínimos, probado y sin aplicar en Neon.
- Pruebas: 23 (`SeguridadTest` 18, `CifradoTest` 5), en verde el 2026-12-30 antes de que Windows bloqueara el PostgreSQL de pruebas.
- La migración se ensayó en Neon con clientes inventados; la rama `ensayo-cifrado-v2` sigue ahí (contiene una copia cifrada de los datos reales: conviene borrarla).

## Auditoría general y señales de carga (2026-12-29)

- Informe: `docs/auditoria-2026-12-29.md`. La tela partida y las manchas se corrigieron en `colorear.ts` (`VOLUMEN` 0,15 y `BRILLO` hacia blanco en vez de recortar). Quedan logos (taurus, ardey, gerou, baki), el vivo de activ y bordes de jobs, just, imperial y storm: son máscaras o fotos, no el pintado.
- Tallas: el PDF da las dos listas en las 28 prendas (hombre 28 a 48, mujer XCH a XXXG). Ya no hay `genero`; `app-guia-tallas` las muestra y `utils/tallas.ts` las separa. En Neon se agregaron las 131 filas que faltaban a los polos.
- Escenario (`components/escenario`) en tarjetas y ficha: telón del color de la prenda (`tonoDeFondo`), focos y piso; la sombra es `.shirt-shadow` (`styles.scss`). Con amarillo el telón se aclara (oscuro se veía oliva); antes se corría al ámbar y parecía naranja (2026-12-30).
- Polo Storm recuperó sus mangas (`scripts/mangas_storm.py`). Datos de clientes: `docs/modelo-encriptacion.md` (v2 programada; falta migrar la base real).
- «Cómo cotizar» (catálogo): cada paso abre `ventana-categoria` con `demo-cotizacion [capitulo]` (`modelo`, `talla`, `cotiza`): se repite sin parar, sin pausa y con la cámara fija. «Bordado incluido» conserva pausa y cámara.
- Animaciones: insignia del carrito, pastilla del menú, prenda que vuela al carrito (`view-transition-name`), `app-palomita` al confirmar y `animate.leave` al quitar.
- Preguntas frecuentes en `components/preguntas` (entrada escalonada, despliegue con `::details-content`, signo + que queda en menos). Las garantías del hero usan `app-palomita [repetir]` (se retraza cada 6 s).
- `prenda-recortada` muestra silueta mientras carga y aro mientras calcula el color (`aria-busy`). `main` mide al menos una pantalla y el titular y la prenda destacada reservan su espacio (CLS de hasta 0,78 a menos de 0,07).

## Vitrina de las tarjetas (2026-12-29)
- El marco del catálogo es una hornacina en arco (`.nicho` en `catalogo.page.scss`): foco arriba, piso, sombra de contacto y pespunte. `--tono` es el color de la prenda (o el de la variante elegida) y tiñe pared, pespunte y sombra. Las gorras se bajan 11 % para apoyarse en el piso.

## Color en las tarjetas (2026-12-29)
- **Colores inmediatos (2026-12-31):** cada prenda está pintada de antemano en todos sus colores (`public/variantes/`, 576 AVIF, 23 MB; normal y `-p3`). Cambiar de color pasó de 0,5–1,9 s a 15–90 ms, sin fundido (medido en local). La tarjeta descarga sus colores al quedar a la vista (`utils/variantes.ts`); si falta un archivo o no hay AVIF, se pinta en el navegador como antes. **Después de tocar fotos, mapas, colores, capas o `colorear.ts`/`logos.ts`/`p3.ts`: `node scripts/generar_variantes.mjs`** (todas, ~4,5 min); `tests/variantes.spec.ts` avisa si se olvida.
- Icono de la pestaña: `public/favicon.svg` (logo de la empresa redibujado del catálogo PDF: «Uni» y el botón como +), con `favicon.ico` y `apple-touch-icon.png` sacados de él.

## Pantalla de bienvenida (2026-12-29)
- Idea: las curvas del fondo son hilos de bordado. Todo vive en `components/bienvenida/`.
- `carrusel-prendas`: 8 prendas por slug (`SLUGS`), cambian cada 3 s (la siguiente se decodifica antes); pausa con el cursor o la pestaña oculta (sin botón de pausa); la imagen baja su margen transparente (`translate: 0 9%`, el menor de las 8) para quedar pegada al nombre; con «reducir movimiento» se queda la primera. Toma el nombre y la tela del catálogo.
- `franja-datos`: «costura viva», un hilo ondulado (vertical bajo 700 px) con un botón de camisa por dato; un destello lo recorre cada 7 s y enciende cada botón (tiempos ligados a las posiciones 12,5/37,5/62,5/87,5 %). Con «reducir movimiento», todo quieto. El botón «Entrar al catálogo» es una etiqueta cosida (`bienvenida.component.scss`).
- `ventana-categoria`: cada dato de la franja es un botón que abre un `<dialog>` con cuatro pestañas (modelos, telas, tallas y bordado; este último es `demo-cotizacion`). Se descarga al primer clic (`@defer`). Mientras está abierta se pausan carrusel, fondo y animaciones CSS; el titular neón y la estrella (JavaScript) siguen. Prendas de muestra por slug en cada `*-categoria.component.ts`. Las tallas no llevan centímetros: el catálogo no los trae.
- `signo-estrella`: el «+» del logo gira 2 s y se abre en estrella a los 3,5 s; descansa 5 s, gira y vuelve a «+», en bucle. `MAS` y `ESTRELLA` tienen los mismos puntos: para otra forma basta cambiar `ESTRELLA`.
- `titulo-luz`: el titular es SVG con contornos de Fraunces y una franja de neón (`--color-neon`) que enciende una línea tras otra (1,4 s cada una y 1,5 s de pausa). Sale del prototipo `docs/prototipos/bienvenida-neon.html`. Los datos (`titulo.datos.ts`) salen de `scripts/generar_titulo_bienvenida.py` (la cabecera dice de dónde bajar la fuente): **cambiar el texto del titular obliga a regenerarlos**.
- `fondo-hilos`: corriente de líneas en un canvas (`AJUSTES`: líneas, colores, opacidades, amplitud, velocidad). La geometría está en `corriente.ts`: las líneas se apilan con separación mínima, no se cruzan. Se juntan a la altura de la franja de datos, se calman detrás de los textos y toman un tinte leve del neón del titular. Ya no toman el color de la prenda.
- Animaciones (solo `transform`/`opacity`): entrada de carga una vez (textos escalonados, prenda con escala, menú y datos con fundido), levitación de la prenda (8 px, 7 s, en `.flota`) y hover (botones suben 2 px, flecha avanza, «×» gira). Con «reducir movimiento» no hay entrada ni levitación.
- Menú (Catálogo, Clientes, Cotizar): al pasar el cursor o enfocar, un destello recorre el borde (10 puntos en `offset-path`, 2,2 s por vuelta) y un resplandor sigue al cursor (`--x`/`--y`, los escribe `luz()`). En táctil solo el resplandor al pulsar; con «reducir movimiento», borde encendido y quieto.
- Letra de menú, botón, datos y rótulos: Bricolage Grotesque (`--grotesca`, solo aquí). Ya no hay «Cómo cotizar», «desplázate», tarjetas de datos ni `app-letras`.

## Un solo backend, Spring Boot 3.5.16 y pruebas (2026-12-29)
- Había dos copias del backend y el `.jar` salía de la vieja, sin la seguridad. Ahora solo vale `catalogo-camisas/backend/`; la vieja (`backend-viejo/`) se envió a la Papelera el 2026-12-30.
- Maven ya no hace falta instalarlo: `mvnw.cmd` lo descarga. Compilar y probar, desde `backend/`: `.\mvnw.cmd clean verify`.
- Spring Boot 3.5.0 → 3.5.16 y OpenPDF 1.3.43 → 1.3.45.
- `SeguridadTest` (11 pruebas por HTTP con un PostgreSQL temporal; no toca Neon): sesión del equipo, bloqueo por clave, límites, códigos de un solo uso, datos cifrados, correo con PDF, CORS, tamaños y cabeceras.
- E2E que necesitan backend: arrancarlo con una base vacía, `ADMIN_USUARIO=equipo`, `ADMIN_CLAVE=clave-de-prueba` y un SMTP de prueba. Los límites por IP también cuentan ahí: reiniciar el backend si aparece un 429.
- Comprobado contra Neon solo leyendo (`ddl-auto=validate`): arranca y las tablas coinciden. **Lento:** `GET /api/productos` tarda ~7 s con Neon porque hace varias consultas por prenda.
- `app.imagenes-dir` es ahora `../public`: arrancar el backend desde `backend/`.

## Tipografía, diseño de catálogos y animaciones (2026-12-28)
- Letras: **Fraunces** (títulos) y **Source Sans 3** (todo lo demás); ya no hay monoespaciada. Tokens en `styles.scss`: escala `--t-xs … --t-xxl`, `--espaciado-rotulo`; solo pesos 400 y 600. No escribir tamaños ni pesos sueltos.
- Catálogo: tarjetas en 3 columnas en escritorio (mínimo 308 px, para que las muestras de 44×44 px quepan en una fila).
- Animaciones: interfaz ≤ 300 ms (cajones ≤ 500; la entrada de la bienvenida llega a 1,1 s), `--ease-salida`, solo `transform`/`opacity` (más cambios de color cortos), `:hover` solo con ratón, `scale(0.97)` al pulsar. Las tarjetas entran solo al cargar (`.resultados.cargado`). Se quitaron: prenda flotando en tarjetas y ficha, destello al cambiar de color, persiana del hero. Se conservan a propósito: titular escrito, contadores, cinta y sol (las letras flotando de la bienvenida se quitaron el 2026-12-29; la prenda de la bienvenida sí levita).
- **Colores Display-P3** (`utils/p3.ts`): solo si `(color-gamut: p3)` y hay lienzo `display-p3`; en sRGB la salida es byte a byte la de antes. Lo pintado (zonas y botones a juego) se escribe con los mismos números como P3; lo demás se convierte de sRGB a P3. Las muestras de color usan la clase `muestra` con `--muestra` (hex) y `--muestra-p3`. La verificación de manchas lee lo pintado en `display-p3` y lo conservado en sRGB. Probar con `chromium --force-color-profile=display-p3-d65`.
- Arreglos del celular (2026-12-31): los 5 de `docs/auditoria-celular-2026-12-31.md`. Campos de 16 px en pantallas táctiles (`styles.scss`); errores con `aria-invalid`, unidos a su campo y con foco en el primero; en la ficha, «Agregar al carrito» va en una barra fija abajo (`.compra-fija`, hasta 860 px).
- Portada del catálogo (2026-12-31): `components/caja-polos/`, dos polos de la misma tela salen juntas de una caja (nunca pasan de su ancho; la madera del gancho solo se ve dentro del cuello, trazado en `cuello`), se detienen y flotan (solo CSS; espera a que se cierre la bienvenida). Se cambian en `PRENDAS`; la tela y los porcentajes salen de sus datos. Conviene elegir prendas sin maniquí ni logo de cliente. Reemplaza la prenda destacada que rotaba con el sol.
- Carteles (2026-12-31): franja oscura entre la cinta y los modelos, `components/carteles/`; prendas, fondos y letras se cambian en `CARTELES`. Los datos (colores, bordados) salen del catálogo, sin precios ni ofertas. Único lugar con peso 800. Al pasar el cursor crecen la prenda y las letras. Por el fondo corre un hilo de oro (`HILO` y `.oro`): tres trazos en vez de desenfoque, y solo con la sección en pantalla.
- Escena de las prendas (`app-escenario`, 2026-12-31, referencias del usuario): en la tarjeta y en la ficha cada prenda flota ladeada entre dos cilindros de luz con un aro que la rodea; las gorras, entre dos bloques con esferas doradas (`forma="bloques"`); se probó un fondo negro con humo y el usuario prefirió los bloques. El telón sigue saliendo del color de la prenda; fotos, colores y logos no se tocan. Todo con degradados, sin `filter: blur`.
- Camisas asomadas por las orillas (`.orilla` y `.asoman`, `catalogo.page`; 2026-12-31): doce polos distintas (`asomadas`) salen a medias de los márgenes izquierdo y derecho a lo largo de «Modelos» (botones, una manga y parte del cuerpo; el resto lo corta la orilla). Al llegar, el margen está vacío un momento; cada una sale de su orilla ya inclinada 30° hacia adentro y ahí se queda (`appAlVer`), sin ciclo ni giro en 3D y solo enseñan el frente, nunca la espalda. Por debajo de 1100 px no hay margen y se asoman sobre el título de cada sección. El usuario **no** quiso el giro dentro de las tarjetas: se quedan con una sola vista. Los filtros se guardan al bajar y vuelven al subir (`.guardados`). Los rótulos de sección van sin puntada debajo.
- El trazo de los iconos de «Cómo cotizar» sigue (se dibuja una vez al entrar en pantalla; sus reglas están en `styles.scss`). Se probó un hilo cosido con el scroll y el usuario prefirió volver a esta versión (2026-12-31).

## Qué es el proyecto
- `catalogo-camisas/`: frontend Angular (catálogo, ficha de producto con cotización, clientes). Servidor de desarrollo: `npx ng serve --port 4201` (en `.claude/launch.json` se llama `catalogo`).
- `catalogo-camisas/backend/` (dentro del repositorio; el único que se usa): Spring Boot + PostgreSQL (Neon). API en `/api` (puerto 8080).
- Fuente de las prendas: `catalogo-camisas/docs/catalogo-2024.pdf` (77 páginas, todas imágenes de 1080×1080, sin texto).

## Contenido del catálogo PDF (78 prendas + portada; detalle en `docs/inventario/inventario-catalogo.md`)
| Sección | Prendas | Estado en la web |
|---|---|---|
| 1. Camisas y playeras | 19 (15 polos + 4 camisas Oxford: Taurus, Elegant, Imperial, Vermun) | **HECHO** (15 polos + 4 camisas Oxford) |
| 2. Equipo de trabajo | 14 (overoles, camisolas, batas, chalecos de seguridad, pantalones, filipina Odevalo) | **HECHO** |
| 3. Equipo alimenticio | 4 (Baki, Premon, Service, Simter; páginas 36 a 39) | **HECHO** |
| 4. Chamarras, chalecos y gorras | 18 (12 chamarras, 3 chalecos y 3 gorras: Moun, Albein, Gerou) | **HECHO** |
| 5. Prendas escolares y sudaderas | 23 (incluye los polos Payis y Stuk) | 2 polos hechos; 21 pendientes |

En la web hay 57 prendas: 17 polos, 4 camisas Oxford, 15 chamarras y chalecos, 14 de equipo de trabajo, 4 de equipo alimenticio y 3 gorras. Faltan 21 (sudaderas y prendas escolares). Las cifras de la página y de las pruebas salen de `PRODUCTOS`.

## Botón Cotizar (2026-12-18)
- Siempre está habilitado (solo se desactiva mientras envía). Si faltan datos no abre la confirmación: avisa en el cuadro negro qué falta («Faltan datos para cotizar: talla, nombre, correo, dirección.») y lleva a la pantalla el primer campo con error, porque antes los errores quedaban fuera de la vista y parecía que el botón no hacía nada.
- El «Cotizar» de la cabecera es un enlace a los modelos y se oculta en el celular por falta de espacio.

## Seguridad (2026-12-28)
Fase 1 de `docs/plan-seguridad.md`.
- Correo de prueba apagado por defecto (`app.correo-prueba` y `app.correo-servicio` ya no traen dirección). Para probar en local hay que poner `app.correo-prueba=` y `app.correo-servicio=` en `~/.uni-mas/claves.properties`; sin la primera, el código de acceso llega al cliente real.
- El frontend toma `API` y `CORREO_PRUEBA` de `src/environments/` (producción: `/api` y sin correo de prueba).
- Códigos de «mis cotizaciones»: 1 por minuto y 5 por hora por correo, aunque se agoten los intentos.
- Límite por IP (`LimitePeticiones`): 10 pedidos/h, 5 códigos/h, 30 consultas/h y 10 fallos de clave/15 min; responde 429 con `Retry-After`. En memoria; detrás de un proxy, configurar `server.forward-headers-strategy` o todos comparten la IP del proxy.
- CORS sale de `app.cors.origenes` (por defecto `http://localhost:*`).
- Variables de producción: `CORREO_PRUEBA` vacía, `CORREO_SERVICIO` (a quién llegan las solicitudes), `CORS_ORIGENES` con el dominio real, `ADMIN_USUARIO`/`ADMIN_CLAVE` (clave larga aleatoria), `CIFRADO_CLAVE` (respaldarla fuera del servidor), `DB_PASSWORD` (y `DB_URL`, `DB_USER`), `SPRING_MAIL_*`. Servir solo con HTTPS.

Fase 2 (2026-12-28).
- **Cómo entra el equipo:** igual que antes (`/equipo`, usuario y clave), pero la clave solo viaja a `POST /api/equipo/sesion`, que devuelve un token de 8 h. El navegador guarda el token (`sessionStorage`, `uni-equipo`), nunca la clave. «Cerrar sesión» lo invalida (`POST /api/equipo/salir`). HTTP Basic ya no existe. Las sesiones viven en memoria: reiniciar el backend obliga a entrar de nuevo. Backend y frontend se publican juntos.
- Bloqueo: 5 fallos de clave o token en 15 min por IP (antes 10) → 429. Las rutas públicas ignoran los tokens y no cuentan.
- El código de «mis cotizaciones» se envía en segundo plano (`@Async`): la respuesta ya no delata si el correo es cliente.
- El correo del pedido sale después de confirmar el guardado (sigue síncrono; `correoEnviado` igual que antes).
- Textos de entrada con tamaño máximo; `POST` con `Content-Length` > 64 KB → 413 (sin `Content-Length` pasa: limitarlo también en el proxy).
- La API responde con `Referrer-Policy: no-referrer` y `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`.
- El build lleva CSP automática (`security.autoCsp` en `angular.json`), que se inserta como `<meta>`; `ng serve` no la pone. No usar `onload="…"` ni otros manejadores en línea en `index.html`: la CSP los bloquea (hoy Angular incrusta las fuentes y quita el que hay; comprobar la consola si cambia eso).
- **Cabeceras que debe poner el hosting de la página** (no se pueden poner desde el proyecto):
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains` (solo si todos los subdominios usan HTTPS)
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Content-Security-Policy: frame-ancestors 'none'` (como cabecera: en `<meta>` no funciona)
- Dependencias: `npm audit` sin vulnerabilidades (2026-12-28); Spring Boot 3.5.16 y OpenPDF 1.3.45 (2026-12-29).

## Correo de prueba (2026-12-18)
- Mientras exista `app.correo-prueba` (sin valor por defecto desde 2026-12-28; variable `CORREO_PRUEBA` o `application-local.properties`), **toda cotización y pedido se envía solo a esa dirección**: no al cliente ni al servicio. El correo empieza con «[CORREO DE PRUEBA] Era para: nombre <correo>». Para producción: `CORREO_PRUEBA` vacía y la solicitud llega a `app.correo-servicio`.
- La página de desarrollo muestra a dónde llega (`correoPrueba` en `src/environments/environment.ts`, debe coincidir con el del servidor); reemplazó a `CORREO_SERVICIO`, que solo se usaba para ese texto.
- Verificado con un servidor SMTP falso: con el correo de prueba el único destinatario es esa dirección; sin él, cliente + copia al servicio.
- La API devuelve `correoEnviado` (falso si se guardó pero el correo no salió) y la página lo dice: aviso rojo «Cotización guardada, pero el correo no se pudo enviar» en lugar de afirmar que se envió. Los errores de red o del servidor también salen en un aviso (cuadro negro, texto rojo) y bajo el formulario.
- La clave de aplicación de Gmail ya está puesta en `~/.uni-mas/claves.properties`; falta comprobar un envío real.

## Correo de la solicitud (2026-12-18)
- Va al administrador (no al cliente): asunto «Solicitud de cotización» (o «de pedido»), saludo «Hola, <app.admin-nombre>:» (`NOMBRE_ADMIN`, por defecto «Equipo de servicio»), datos del cliente (nombre y dirección de envío), PDF adjunto y firma con el nombre del cliente. `Reply-To` = correo del cliente. Destino: `app.correo-prueba` si existe; si no, `app.correo-servicio`. Ya no se manda copia al cliente.

## Auditoría general de las 28 prendas (2026-12-18)
- Método: `scripts/auditar-prendas.mjs` (píxeles y auditoría completa; ahora hay que pasarle las gorras como argumentos) y `scripts/capturar-todos-colores.mjs <carpeta> [slug…]` (cada prenda en todos sus colores) para revisar a ojo en láminas y con zoom a cuellos y bordes. El resultado de las dos auditorías automáticas no vio los defectos de abajo: hay que mirar a ojo.
- **Camisa Vermun**: el interior marino del cuello incluía lóbulos de sombra con borde difuso (manchas en cualquier color). Ahora solo se conservan las dos tiras marino junto a la espuma (`FILA_CUELLO['vermun'] = 196` en `generar_mascaras_camisas.py`); el resto del cuello es tela y toma el color.
- **Camisa Imperial**: la sombra gris que cae sobre el canesú blanco, junto al cuello, se pintaba como tela negra (mancha de color en la punta derecha). Por encima de `FILA_CANESU` los umbrales son más estrictos (la sombra se conserva gris).
- **Taurus, Elegant, Imperial, Vermun**: el borde entre la espuma del maniquí y la tela tenía dientes y píxeles claros sin pintar; ahora la espuma se engorda 2 px y se alisa con una mediana (todas las máscaras de `public/camisas-mascaras/` se regeneraron con el script).
- Sin cambios, revisadas a ojo en todos sus colores: los 17 polos, las 4 prendas de equipo alimenticio y las 3 gorras. Los ΔE altos de la auditoría completa (Activ, Mariner, Trimen, Versa, Clintec) son sombras naturales de cuellos y mangas.
- Conocido, no es defecto: Elegant en Rojo reporta 276 px «sin pintar» (la tela coral original ya es casi ese rojo). En Taurus queda una raya clara fina a lo largo del cuello: es el borde iluminado de la espuma del maniquí, no tela.
- Gerou en Amarillo muestra algo de claroscuro en la copa (la gorra negra casi no tiene detalle de luz y al subir el color se amplifica).

## Gorras (2026-12-18)
- Única sección de accesorios del catálogo PDF: página 77 con 3 gorras en una sola foto: **Moun** (azul marino liso), **Albein** (blanca, bordado «UBS») y **Gerou** (negra, bordado de taquería). Categoría nueva `Gorras` (chip y sección «Gorras» en el catálogo), corte `gorra`, slugs `gorra-moun`, `gorra-albein`, `gorra-gerou`. El resto del catálogo PDF no trae más accesorios (son chamarras, chalecos, sudaderas, etc.).
- Mismo método que las demás: `scripts/recortar_gorras.py` (rembg; las 3 gorras salen de la misma página con una caja cada una, escaladas por el ancho), `scripts/generar_mascaras_gorras.py` (cuerpo = toda la tela; bordado = logos, se conserva; halo = zona 7) y `scripts/auditar-gorras.mjs`. Imágenes en `public/gorras/`, `gorras-recorte/` (png + webp sin pérdida) y `gorras-mascaras/`.
- Auditoría de manchas: 322 comprobaciones, 0 fallas; 34 de la auditoría completa, 0 fallas. `data.sql` (bloque `seed_gor`) y Neon ya tienen las 3 (28 productos en total).
- Decisiones a confirmar: el catálogo no trae tela ni precio de las gorras (material «Tela por confirmar», sin precio) y la página repite las dos tablas de tallas de las demás prendas, así que quedaron con las 18 tallas; lo normal en una gorra sería talla única.
- **Gerou**: se conservan todas las letras e imágenes del bordado (TAQUERÍA, EL RINCONCITO, DESDE 1996 y el emblema, con el rojo oscuro de «EL») con un contorno de 2 px; el negro entre letras toma el color de la gorra.
- **Albein (2026-12-29)** — las letras NO se dibujan: es el bordado real de la foto. `scripts/bordado_albein.py` traza el contorno de U, B y S (con su filo) y lo marca como zona 7, que no se pinta; le da nitidez y refuerza el marino de la S. Sustituye al sistema de zonas lisas (`CAPAS_ALBEIN`), que rompía la B y la S. El recorte sin retocar está en git (6306aaa).
- Gerou: el bordado sigue siendo el de la foto. Hay una versión redibujada más legible, sin aplicar, pendiente de que el usuario la apruebe.
- Retoque de Olimpia: `scripts/retocar_mascara_olimpia.py` (motas de «detalles» del cuello). `generar_mascaras.py` falla hoy en `zonificar` (`vivo` sin definir): no correrlo entero.
- Moun no lleva bordado. Las máscaras de gorras se regeneran con `python scripts/generar_mascaras_gorras.py <carpeta con recorte/> <salida>` y se copia `mascaras/<clave>.png` a `public/gorras-mascaras/`.
- Pruebas e2e: 28 prendas en total y 3 pruebas nuevas de Gorras (sin ejecutar todavía).

## Panel Clientes para el público (2026-12-18)
- `/clientes` ya es público: el cliente escribe su correo, recibe un código de 6 dígitos (vale 10 min, un solo uso, 5 intentos, 1 envío por minuto) y ve solo sus cotizaciones y pedidos. Backend: `MisCotizacionesController` (`POST /api/mis-cotizaciones/codigo` responde siempre 204 para no revelar quién es cliente; `POST /api/mis-cotizaciones` valida el código). Los códigos viven en memoria (se pierden al reiniciar y no sirven con varios servidores). En modo de prueba el código llega al correo de prueba.
- El panel interno del equipo (usuario y clave, lista de todos los clientes, alta manual) pasó a `/equipo`, sin enlace en el menú.
- Sin verificar: el camino feliz (código correcto → lista), porque el código solo llega por correo.

## Botón Predeterminado (2026-12-18)
- Su círculo muestra los colores de fábrica de cada prenda (hasta 3) en franjas verticales iguales de cortes rectos, no el blanco/negro de antes. Los colores están a mano en `ORIGINALES` de `productos.data.ts` (campo `originales` del producto); `muestraOriginal()` en `utils/colores.ts` arma el degradado. Prenda nueva: agregar su entrada ahí.

## Rendimiento y botones (2026-12-18)
- Medición: `PUERTO=4201 CPU=4 node scripts/perfil.mjs` (fotogramas lentos y tareas largas por fase, con la CPU 4 veces más lenta). Para ver el rendimiento real hay que usar la compilación de producción (`npx ng serve --configuration production`); el servidor de desarrollo manda ~6 MB de JavaScript sin minificar (producción: 87 KB comprimidos).
- Causas del lag y arreglos: (1) el sol del hero giraba con un bucle `requestAnimationFrame` que repintaba el SVG 60 veces por segundo → ahora es una animación CSS de `transform`; (2) una capa de grano a pantalla completa con `mix-blend-mode: multiply` mezclaba cada fotograma → sin mezcla; (3) `backdrop-filter` (desenfoque) sobre la cabecera, el tercio inferior y la etiqueta de color, que se recalculaba con cada movimiento de la imagen → quitado; (4) 25 tarjetas con `view-transition-name` → solo la tarjeta que se abre; (5) cada tarjeta cargaba una máscara (la imagen completa otra vez) para el destello → ahora solo mientras dura; (6) las 25 imágenes se pedían de golpe → `loading="lazy"`; (7) la luz de la bienvenida cambiaba variables CSS del contenedor en cada movimiento (recalculaba estilos de todo el panel) → ahora mueve con `transform` un solo elemento, una vez por fotograma; (8) lo que está fuera de pantalla no se maqueta (`content-visibility: auto` en tarjetas, secciones y pie); (9) los trazos «dibujar» corrían en bucle → una vez; (10) se pedían 5 familias de letra, 2 sin uso, con la hoja bloqueando el primer dibujo → 3 familias y sin bloqueo.
- Botones: animación común en `styles.scss` (se levantan 2 px al pasar el cursor, se hunden al pulsar; solo `translate`/`scale`; respeta «reducir movimiento»). «Ver los modelos» del carrito vacío es un botón.

## Colores, bienvenida y carrito (2026-12-18)
- Colores de la marca como tokens en `styles.scss`: `--pavo` (#0a5c7a), `--pavo-profundo`, `--cielo` (#7fd3f0) y `--tinta-cielo`, con sus versiones `-rgb` para transparencias. `--acento`, `--bosque` y `--neon` apuntan a ellos, así que la bienvenida y el panel principal (acentos, fondos oscuros, botones principales, pestaña activa, sello, foco de los campos) usan los mismos colores. No hay colores de la marca escritos a mano en las páginas. Los errores siguen en rojo (`.error`) y los avisos de éxito en verde.
- **Agregar al carrito** guarda la prenda y va directo a `/carrito`. La talla puede quedar sin elegir: se elige en el carrito (un selector por prenda) y sin ella no se levanta el pedido.
- **Aviso al agregar**: «Agregado al carrito» con palomita, texto verde y cuadro negro, abajo al centro, 3,5 s. `services/aviso.service.ts` + `components/aviso` (vive en `app.html`, así sigue visible tras ir al carrito y sirve para otros avisos).
- **Bienvenida**: sale en cada carga de la página (también al refrescar, en cualquier ruta) (2026-12-18: el logo «Uni +» ya no la abre; lleva al panel principal, el catálogo `/`). La clave `uni-bienvenida` de `sessionStorage` ahora solo sirve para omitirla (las pruebas); la página ya no la escribe.

## Estructura del código (reorganización 2026-12-17)
Cada página/componente grande tiene su `.ts` (solo lógica), su `.html` (plantilla) y su `.scss` (estilos; scss porque así está configurado el proyecto).
- `app.routes.ts`: único archivo que importa las páginas, todas con `loadComponent` (carga bajo demanda). Nadie más las importa.
- `models/pedido.model.ts`: modelo del cliente y de lo que pide (`Cliente`, `DatosCliente`, `Cotizacion`, `LineaCotizacion`, `TipoSolicitud`, `ItemCarrito` y lo que envía/recibe la API). `models/producto.model.ts`: la prenda y su `Precio`.
- `services/catalogo.service.ts` solo llama a la API (`GET /productos` → precios) y expone `productos`, `porSlug`, `precioDe`; la búsqueda (`buscar`) pasó a `catalogo.page.ts`. `clientes.service.ts` y `carrito.service.ts` no definen modelos.
- `utils/api.ts`: `API` y `CORREO_SERVICIO`. `utils/colores.ts`: nombres/plurales de colores y `detalleLineas`. `utils/reparto.ts`: clase `Reparto` (piezas por color). `utils/validadores.ts`: límites, validadores, `crearFormCliente()` y `datosDeCliente()`.
- `components/campos-cliente`: los tres campos del cliente (nombre, correo, dirección) con contador, filtro y errores; los usan la ficha, el carrito y Clientes (antes estaban copiados tres veces). Los estilos repetidos (`.migas`, `.error`) viven en `styles.scss`.
- Sin usar (no se borraron): `components/camisa` y `components/welcome-panel` (ninguna plantilla los referencia; la bienvenida real es `components/bienvenida`).
- Pendiente: pasar CodeRabbit. Necesita el CLI instalado y autenticado (lo instala el usuario) y que el proyecto sea un repositorio git (hoy no lo es: `git init` y un commit base).

## Carrito, Levantar pedido y validaciones (2026-12-17)
- **Levantar pedido**: botón en la cabecera arriba a la derecha (entre el carrito y Cotizar; en el celular se oculta y queda el carrito). **No está en la ficha de la prenda** (ahí solo Cotizar y Agregar al carrito) (cierra el panel y lleva al carrito). Distingue «cotización» (consulta, `COT-####`) de «pedido» (`PED-####`): columna nueva `pedido.tipo` (`cotizacion` por defecto; nula en lo antiguo = cotización); el correo y la confirmación lo dicen.
- **Carrito**: servicio `carrito.service.ts` (se guarda en `localStorage`), página `/carrito` con el formulario del cliente y botón **Levantar pedido** (un pedido por prenda; lo que falla se queda en el carrito) y botón con insignia arriba a la derecha de la cabecera. **No está en la bienvenida**.
- **Validaciones** (`utils/validadores.ts` + `directives/filtro-entrada.directive.ts`, y las mismas reglas en `Cliente.java`):
  - Nombre: solo letras mayúsculas, minúsculas y acentos (más espacios entre palabras); los números, símbolos y flechas ni se pueden teclear. De 3 a **200** caracteres.
  - Correo: hasta **100** caracteres; se permiten letras, números, `. _ + - @`, comillas y flechas `< >`. Se acepta `correo@x.com`, `<correo@x.com>` y `"Nombre" <correo@x.com>`, pero **se guarda solo la dirección**.
  - Dirección de envío: de 8 a **500** caracteres.
  - Se aplican en la ficha, el carrito y el alta de la página Clientes. La «clave» del acceso del equipo no se tocó.
- Los 200 / 100 / 500 se tomaron como **máximos** (con mínimo de 200 o 500 nadie podría enviar el formulario). Para cambiarlos: constantes `MAX_*` en `validadores.ts` y `@Size` en `Cliente.java`.
- Base de datos: `pedido.tipo varchar(20)` nueva y `cliente.direccion` ensanchada a `varchar(2000)` (el texto cifrado de 500 caracteres con acentos ocupa ~1 400). Ya aplicado en Neon. En `application.properties`, `hibernate.validator.apply_to_ddl=false` evita que Hibernate reduzca esas columnas al tamaño de `@Size` (con `update` las dejaba en 200/100/500 y fallaban los inserts).

## Piezas por color con contadores (2026-12-17)
- En la ficha de cada prenda (`producto.page.ts`): «Piezas del pedido» = total (por ejemplo 32) que se reparte por color, con un contador por fila («10 naranjas de 32»), un medidor y el aviso «faltan N por asignar». No se puede cotizar hasta asignar todas. Con un solo color, las piezas siguen al color elegido arriba; con varios, una pieza nueva sale del original (la bolsa sin repartir) y luego del color con más piezas.
- Una talla por solicitud (igual que antes); lo que se reparte por color son las piezas.
- API: `POST /api/pedidos` ahora recibe `lineas: [{color, cantidad}]` (en lugar de `color` y `cantidad` sueltos), máximo 20 líneas y 1000 piezas en total; un color repetido suma. Guarda **una fila de `pedido` por color**; todas comparten `pedido.cotizacion` (id de la primera línea = número COT). Responde con `lineas` y el total. El correo lista las piezas por color. `GET /api/pedidos` sigue devolviendo filas; el frontend las agrupa por `cotizacion ?? id`, así «N cotizaciones» del cliente cuenta solicitudes y no colores.
- Base de datos: columna nueva `pedido.cotizacion bigint` (nula en los pedidos viejos). Ya se agregó en Neon (`ALTER TABLE pedido ADD COLUMN IF NOT EXISTS cotizacion bigint`); con `ddl-auto=update` Hibernate la crea sola.
- `target/catalogo-0.0.1.jar` se reconstruyó con las clases nuevas (copia previa: `catalogo-0.0.1.jar.antes-reparto`); sigue trayendo el `data.sql` viejo, por eso el comando de arriba usa `--spring.sql.init.mode=never`. Maven sigue sin estar instalado: se compiló con `javac` contra las librerías del propio jar.
- Probado contra una rama temporal de Neon (`prueba-reparto-por-color`): 2 colores con uno repetido → 201 y 2 filas con la misma `cotizacion`; color que no ofrece, sin líneas, más de 1000 piezas, talla inválida y el formato viejo → 400. No se corrieron los e2e que necesitan el backend (Clientes y cotización completa).
- También: la galería de la ficha ya no es `sticky` en pantallas angostas (tapaba el formulario al bajar en el celular).

## Panel de bienvenida (2026-12-17)
- Colores: fondo azul pavo (`--pavo: #0a5c7a`) y acento azul claro (`--cielo: #7fd3f0`), en lugar del fondo oscuro con naranja neón. Solo en `bienvenida.component.ts`; el resto del sitio no cambió.
- Logo «Uni +» más grande (hasta 4,2 rem), con el + en azul claro, halo suave y la leyenda «camisería».
- Menú arriba a la derecha con Catálogo, Clientes y Cotizar (como la cabecera del catálogo): cada botón cierra el panel y lleva a `/`, `/clientes` o `/#modelos`.

## Checklist por prenda nueva (obligatorio, también en la base de datos)
**Base de datos** (`backend/src/main/resources/data.sql` **y** Neon, con una transacción y `ON CONFLICT DO NOTHING`):
1. `modelo`: un nombre por prenda, con la primera letra en mayúscula (Baki, Premon, Service y Simter quedaron en minúsculas: pendiente de unificar).
2. `material`: solo si es nuevo (por ejemplo `Oxford`).
3. `producto`: `slug` (`<corte>-<clave>`), `nombre`, `modelo_id`, `material_id`. `precio` y `descuento` vacíos («por cotizar»): no inventar precios.
4. `producto_color`: los 6 colores del catálogo + `Original`, menos el color de fábrica de la prenda (`sin`).
5. `producto_talla`: unisex = las 18; solo hombre = 11 numéricas; solo mujer = 7 de letras.
6. `imagen`: 2 filas con el color `Original`: la foto del catálogo (`por_defecto = true`) y el recorte `.webp` (`por_defecto = false`).
7. Verificar con una consulta en Neon: el producto aparece, y sus conteos de colores, tallas e imágenes (1 por defecto) son los esperados; el total sube en las prendas que se agregaron.
**Frontend y calidad** (cada una se verifica antes de dar la prenda por terminada):
8. `Categoria` en `producto.model.ts`, la función de la prenda en `productos.data.ts`, chip y grupo en `catalogo.page.ts`, conteos en `tests/flujo.spec.ts`.
9. Imágenes en `public/`: foto, recorte (`png` + `webp` sin pérdida) y mapa de zonas.
10. Maniquí: **se conserva** en la vista previa (decisión del 2026-12-17: se probó quitarlo y se revirtió). `scripts/quitar_maniqui.py` queda guardado pero no se aplica; para volver a quitarlo basta correrlo, y para dejarlo como está, guardar el `.webp` desde el `.png` (`lossless=True, method=6, exact=True`).
11. Auditoría `node scripts/auditar-prendas.mjs` sin fallas nuevas, láminas de `scripts/capturar-prendas.mjs` en `docs/auditoria-telas/` revisadas a ojo y pruebas e2e en verde.
12. Actualizar este archivo.

## Camisas Oxford (sesión 2026-12-17)
- Prendas: Camisa Taurus, Elegant, Imperial y Vermun (`camisa-taurus`, etc.), unisex, categoría `Camisas`, chip y sección «Camisas Oxford» en el catálogo. Sin precio ("por cotizar"). Páginas 17 a 20 del PDF.
- Qué cambia de color (zona `cuerpo`): toda la tela de Taurus, Elegant y Vermun; en Imperial solo los paneles **negros** (cuerpo, cuello y puños). Se conservan: interior marino del cuello (solo Vermun; el de Elegant toma el color elegido desde 2026-12-30, `scripts/retocar_cuello_elegant.py`), bordado (Taurus, Vermun), botones blancos (Elegant, Vermun) y, en Imperial, el canesú blanco y los paneles rojos. Los botones de Taurus (blanco/blanco) e Imperial (negro/negro) se pintan con la tela.
- Imperial no ofrece el color Negro (es la prenda de fábrica). El catálogo dice «manga larga» en las 4, pero Imperial en la foto es de manga corta: la ficha dice manga corta.
- Taurus: rembg dejó trozos de fondo (lila y azul) entre las mangas y el cuerpo; Elegant, una tira clara. Se quitan en `recortar_camisas.py` (`QUITAR_AZULADO`).
- Archivos nuevos: `scripts/recortar_camisas.py`, `scripts/generar_mascaras_camisas.py`, `scripts/auditar-camisas.mjs` (puerto con `PUERTO=4201`, por defecto 4201); imágenes en `public/camisas/`, `camisas-recorte/` (png + webp sin pérdida), `camisas-mascaras/`.
- Código: `Categoria` + `'Camisas'` en `producto.model.ts`, función `camisa()` en `productos.data.ts`, chip y grupo en `catalogo.page.ts`, `data.sql` (bloque `seed_cam`) y `tests/flujo.spec.ts` (25 prendas + 3 pruebas nuevas).
- Neon: ya insertadas (material `Oxford`, 4 modelos, colores, 18 tallas, 2 imágenes cada una). Total: 25 productos.
- Maniquí: se probó quitarlo en 13 prendas y se revirtió a petición del usuario; siguen con maniquí como en el catálogo. Auditoría y láminas en `catalogo-camisas/docs/auditoria-telas/` (las láminas «después» muestran la prueba sin maniquí).
- Resultado: auditoría de píxeles 551 comprobaciones, 6 fallas (todas «Elegant → Rojo, sin rellenar», 276 px = 0,07 % contra el límite de 0,02 %; a ojo se ve limpia: son sombras rojas oscuras que ya eran del tono del color nuevo); transiciones 46/46; 25 pruebas e2e en verde en móvil y las del escritorio también (3 dieron timeout en la primera corrida por arranque en frío y pasaron al repetir).

## Qué se hizo antes (Equipo alimenticio)
- Prendas: Filipina Chef Baki (`filipina-baki`), Delantal Premon (`delantal-premon`), Mandil Completo Service (`mandil-service`) y Mandil Completo Simter (`mandil-simter`), todas unisex y con cambio de color.
- Qué cambia de color (zona `cuerpo`): toda la filipina; el delantal rojo; la **falda negra** del Service (el chaleco gris NO); el mandil negro del Simter. Se conservan la camisa de lunares, vivos, botones, bordados y franjas.
- Se quita de la lista de colores el de fábrica de cada prenda (Negro; en Premon, Rojo), igual que en los polos.
- Sin precio ("por cotizar"): el catálogo no trae precios. Material: Baki "50% poliéster 50% algodón", Premon gabardina, Service y Simter piqué.
- Correcciones hechas a mano tras revisar a ojo: cuña negra del cuello de Baki; aro de color en los botones de Baki; cintura punteada de Premon; zona sin pintar y botón pintado en Service; manga derecha de Simter (faltaba); punto rojo en la manga derecha de Baki (retocado en el recorte).

### Archivos tocados
- Datos y modelo: `src/app/data/productos.data.ts`, `src/app/models/producto.model.ts` (Categoria `Equipo alimenticio`, Genero `Unisex`, `TIPO_CORTE`).
- UI: `src/app/pages/catalogo/catalogo.page.ts` (grupos por sección + chip `Equipo alimenticio`), `src/app/pages/producto/producto.page.ts`, `src/app/utils/colorear.ts` (`mapaDe` ya no está fijo a `polos`).
- Pruebas: `tests/flujo.spec.ts` (conteos 17→21 y 3 pruebas nuevas).
- Backend: `backend/src/main/resources/data.sql` (4 prendas; los precios de ejemplo ahora solo aplican a `polo-%`).
- Imágenes nuevas en `public/`: `alimenticio/` (foto), `alimenticio-recorte/` (png + webp sin pérdida), `alimenticio-mascaras/`.
- Scripts nuevos en `scripts/`: `recortar_alimenticio.py`, `generar_mascaras_alimenticio.py`, `auditar-alimenticio.mjs`.

## Cómo regenerar las imágenes de una prenda
Requisitos: Python con numpy, scipy, Pillow, pypdf (instalé `pypdf` con `pip install --user`) y `rembg` con los modelos `isnet-general-use` y `u2net` ya en `~/.rembg/models`.
```
python scripts/recortar_alimenticio.py docs/catalogo-2024.pdf <carpeta>
python scripts/generar_mascaras_alimenticio.py <carpeta> <carpeta>
```
Luego copiar a `public/`: `recorte/<clave>.png` → `alimenticio-recorte/`, máscara → `alimenticio-mascaras/`, foto → `alimenticio/`, y guardar el WebP **sin pérdida**: `Image.open(png).save(webp, lossless=True, method=6, exact=True)`.
Zonas de la máscara (valor × 32): 1 cuello, 2 cuerpo, 3 mangas, 4 detalles (se conservan), 5 logos y botones, 6 interior, 7 maniquí/halo.
Si cambia la composición del recorte (por ejemplo, al agregar una manga) hay que actualizar los polígonos del maniquí en `generar_mascaras_alimenticio.py`.

## Cómo verificar (regla del proyecto: cero manchas)
1. Arrancar el servidor en el puerto 4201.
2. `node scripts/auditar-alimenticio.mjs` corre `verificarPixeles` y `auditoriaCompleta` sobre las 4 prendas (en el navegador queda `window.verificarColores`).
3. Revisar a ojo cada prenda en cada color, con zoom a los bordes (las auditorías no encuentran todo: Premon y Service tenían defectos que solo se vieron a simple vista).
4. Pruebas e2e: `npx playwright test` (las de Clientes y Cotización necesitan el backend en marcha).

Resultado actual: manchas 358 comprobaciones, 0 fallas; transiciones de color 30/30 por prenda; 30 pruebas e2e en verde (sin Clientes/Cotización).

## Base de datos (Neon)
- Proyecto `Lavanderia_app` (id `super-darkness-33250964`), base `neondb`. Es el único proyecto de la cuenta y contiene las tablas del catálogo.
- Ya se insertaron las 4 prendas (4 modelos, 2 materiales nuevos, colores, 18 tallas e imágenes). Total: 21 productos, 1 pedido, 2 clientes. Precios vacíos.
- Para correr el backend contra Neon (usa `~/.uni-mas/claves.properties`, fuera del proyecto):
```
cd backend
java -jar target/catalogo-0.0.1.jar --spring.profiles.active=local
```
  El perfil local ya evita que el arranque cambie tablas o cargue datos.
- El `.jar` se genera con `.\mvnw.cmd clean verify` y ya trae el `data.sql` con las 28 prendas.

## Pendiente / decisiones abiertas
- **Service:** ¿recolorear también el chaleco gris cuadriculado? Hoy solo cambia la falda (está en `zonas_oscura` de `generar_mascaras_alimenticio.py`).
- **Service:** la auditoría estricta de ΔE (límite 3) marca 3.3 a 3.9 en 4 colores por la luz lateral de la foto (los 17 polos fallan esa auditoría 113 veces; no es la oficial).
- **Simter:** quedan 2 manchitas grises de fondo junto al mandil (~10×25 px y 6×5 px); no cambian con el color.
- **Baki:** la foto del catálogo (`public/alimenticio/baki.jpg`) conserva el punto rojo de la manga; la web usa el recorte retocado.
- **Precios reales** de todas las prendas (los de los polos en `data.sql` son de ejemplo).
- **Cotización real** de punta a punta sin probar: crea pedido y cliente y manda correo.
- Texto del panel de bienvenida (`welcome-panel.component.ts`) solo habla de polos.
- Siguen 21 prendas del catálogo: sudaderas y prendas escolares.

## Recomendación para la siguiente sección
Mismo método que el de equipo alimenticio: recortar con `rembg` (vigilar mangas y piezas separadas que se pierden), máscara por zonas, revisar a mano, auditar y cargar en Neon con una transacción (`ON CONFLICT DO NOTHING`).
