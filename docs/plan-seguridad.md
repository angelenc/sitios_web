# Plan de seguridad — Uni + catálogo (2026-12-28)

Base: lectura del código (frontend Angular `src/`, backend Spring Boot `backend/src/`). No se ejecutó la app ni se auditaron dependencias. Rutas de backend relativas a `backend/src/main/java/com/uni/catalogo/`.

## Lo que ya está bien
- Spring Security con HTTP Basic y BCrypt; solo son públicos ver productos, enviar pedidos y pedir/usar el código de «mis cotizaciones» (`Seguridad.java:31-35`).
- Datos personales cifrados en la base con AES-256-GCM (`Cifrador.java`), clave maestra fuera del repositorio (variable `CIFRADO_CLAVE`).
- Secretos solo por variables de entorno; `application-local.properties` y `.env` están en `.gitignore`.
- Códigos de 6 dígitos con `SecureRandom`, comparación en tiempo constante, 10 min de vigencia, un solo uso.
- Sin SQL concatenado (repositorios derivados de Spring Data); validación `@Valid` en las entradas; correos en texto plano (sin inyección HTML); el frontend no usa `innerHTML` ni `bypassSecurityTrust*`.

## Fase 1 — antes de publicar la página (bloqueantes)

| # | Riesgo | Dónde | Qué hacer |
|---|---|---|---|
| 1.1 ✅  El correo de prueba recibe **todos** los pedidos, códigos y datos de cualquier cliente, y la página pública lo muestra | `application.properties:17,19` (valor por defecto), `src/app/utils/api.ts:7`, `mis-cotizaciones.page.html:26` | Sin valor por defecto: `app.correo-prueba=${CORREO_PRUEBA:}`; en producción vacío. Que el frontend no muestre la dirección (o la pida al backend solo en modo prueba). **Hecho.** |
| 1.2  Todo viaja por http: la clave del equipo va en Base64 en cada petición | `src/app/utils/api.ts:10` (`http://localhost:8080/api`) | Publicar solo con HTTPS (el proveedor de hosting o un proxy). URL de la API por entorno (`environment.prod.ts`), nunca `http://` en producción. Activar HSTS. **Parcial: URL de la API por entorno (`/api`); falta HTTPS y HSTS en el hosting.** |
| 1.3 ✅  Fuerza bruta de los códigos: al agotar 5 intentos se puede pedir otro código al instante | `MisCotizacionesController.java:67, 78-79` | Llevar el freno de reenvío en un registro aparte que no se borre al fallar (p. ej. `ultimoEnvio` por correo) y limitar códigos por correo y por hora (p. ej. 5/h). **Hecho.** |
| 1.4 ✅  Endpoints públicos sin límite de peticiones: spam de pedidos (cada uno manda un correo y crea clientes), pedidos de código y prueba de claves del equipo | `ApiController.java:102`, `MisCotizacionesController.java:61,74`, HTTP Basic | Limitar por IP (filtro con Bucket4j o el rate limit del proxy/hosting): p. ej. 10 pedidos/h, 5 códigos/h y 10 intentos de clave/15 min por IP. **Hecho (`LimitePeticiones`).** |
| 1.5 ✅  CORS solo admite `localhost` | `ApiController.java:24-25`, `MisCotizacionesController.java:29` | Origen permitido = dominio real, leído de una propiedad (`app.cors.origen`); quitar `localhost` en producción. **Hecho (`app.cors.origenes` / `CORS_ORIGENES`).** |
| 1.6  Secretos de producción | variables `DB_PASSWORD`, `CIFRADO_CLAVE`, `ADMIN_USUARIO`, `ADMIN_CLAVE`, `SPRING_MAIL_*` | Cargarlos en el gestor de secretos del hosting; clave del equipo larga (≥ 16 caracteres, aleatoria); **respaldar `CIFRADO_CLAVE` fuera del servidor**: si se pierde, los datos de clientes no se recuperan. Rotar la contraseña de Neon si alguna vez se compartió. **Pendiente: variables documentadas en PROGRESO.md; cargarlas al publicar.** |

## Fase 2 — endurecimiento (primeras semanas)

| # | Riesgo | Dónde | Qué hacer |
|---|---|---|---|
| 2.1 ✅ | Panel del equipo: un usuario fijo, sin bloqueo, credencial permanente guardada en `sessionStorage` | `Seguridad.java:20-21,47-51`, `clientes.service.ts:33-49` | Bloqueo temporal tras 5 fallos; cambiar Basic por un inicio de sesión que entregue un token con vencimiento (p. ej. 8 h) y no guardar la contraseña en el navegador. Con más personas, usuarios en la base. **Hecho (token de 8 h; usuarios en la base, pendiente).** |
| 2.2 ✅ | Se puede saber si un correo es cliente midiendo el tiempo de respuesta (el correo se envía antes de responder) | `MisCotizacionesController.java:68,71` | Enviar el código de forma asíncrona (`@Async`) para que el tiempo no dependa de si existe el cliente. **Hecho.** |
| 2.3 | Cabeceras de seguridad del sitio: sin CSP | `src/index.html` | En el hosting: `Content-Security-Policy` (self + fonts.googleapis/gstatic + la API), `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'`. O alojar las fuentes localmente y prescindir de Google Fonts. **Parcial: CSP automática en el build y cabeceras de la API; faltan las del hosting (ver PROGRESO.md).** |
| 2.4 ✅ | Campos sin tamaño máximo | `ApiController.java:28,32-33` (`color`, `producto`, `talla`) | `@Size(max = 50)` o similar; límite de tamaño del cuerpo de la petición en el servidor. **Hecho.** |
| 2.5 ✅ | Envío de pedido y correo en la misma transacción: un correo lento retiene la conexión | `ApiController.java:104,137` | Enviar el correo después de confirmar la transacción (`@TransactionalEventListener` o `@Async`). **Hecho.** |
| 2.6 ✅ | Dependencias | `backend/pom.xml` (Spring Boot 3.5.0, OpenPDF 1.3.43), `package.json` (Angular 22) | `npm audit` y OWASP Dependency-Check / `mvn versions:display-dependency-updates`; subir a los parches más recientes; Dependabot o Renovate si el proyecto pasa a git. **Hecho: `npm audit` limpio, Spring Boot 3.5.16 y OpenPDF 1.3.45.** |

## Fase 3 — operación continua

**Estado (2026-12-30):** hechos registros sin datos personales, cifrado v2 con cambio de clave (falta migrar la base real), borrado de datos de un cliente, repositorio git sin secretos y avisos `ALERTA` en el registro. Pendiente del hosting: enviar esos avisos a un correo. Pendiente en Neon: ensayar una restauración.

- **Logs:** no registrar correos ni direcciones; revisar `CotizacionCorreoService.java:72,93` (la excepción de correo puede llevar la dirección).
- **Cifrado:** el IV determinista deja ver qué filas tienen datos iguales (límite documentado en `Cifrador.java:19`); aceptable para buscar por correo. Para poder rotar la clave, usar el prefijo de versión (`v1:` → `v2:`) y re-cifrar al arrancar.
- **Respaldos** de la base (Neon tiene ramas y restauración por tiempo) y prueba de restauración.
- **Monitoreo:** alertas por picos de 401 (fuerza bruta) y de pedidos/códigos por IP.
- **Git:** iniciar el repositorio con el `.gitignore` actual y revisar que ningún archivo con secretos entre en el primer commit.
- **Datos personales:** aviso de privacidad (qué se guarda, para qué, cómo pedir el borrado) y un endpoint del equipo para borrar un cliente.

## Pruebas para confirmar
Automatizadas en `backend/src/test/java/com/uni/catalogo/SeguridadTest.java`, salvo la comparación de tiempos de `/codigo`.
- Fase 1: pedir código → fallar 5 veces → pedir otro de inmediato debe ser rechazado; 11.º pedido en una hora desde la misma IP → 429; con el dominio real, una petición desde otro origen debe fallar por CORS.
- Fase 2: 6 claves erróneas en el panel → bloqueo temporal; tiempos de `/codigo` iguales con correo existente y no existente.
