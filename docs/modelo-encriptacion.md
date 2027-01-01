# Modelo de encriptación de datos — Uni +

Fecha: 2026-12-29. Protege la base de datos y, sobre todo, los correos que los clientes escriben en «Clientes», en la ficha y en el carrito. **Estado (2026-12-30): versión 2 programada y probada; falta migrar la base real, que sigue en versión 1.** Este archivo no contiene claves ni datos de clientes.

Rutas de Java relativas a `backend/src/main/java/com/uni/catalogo/`.

## 1. En pocas palabras

- Hoy el nombre, el correo y la dirección ya se guardan cifrados con AES-256. Quien robe solo la base no puede leerlos.
- Lo que falta: que dos datos iguales no se vean iguales, que un dato no se pueda mover de lugar, poder cambiar la clave sin perder nada y sacar las claves de una carpeta que se sincroniza.
- Cifrar no lo resuelve todo: si alguien entra al servidor o roba la clave, puede leer los datos. Por eso el modelo también cubre accesos, viaje de los datos, respaldos y borrado.

## 2. Qué se protege y dónde está

| Dato | Dónde vive | Nivel |
|---|---|---|
| Correo | `cliente.correo` | Alto: identifica a la persona y abre su historial |
| Nombre y dirección | `cliente.nombre`, `cliente.direccion` | Alto |
| Código de acceso de 6 dígitos | Memoria del servidor, 10 minutos | Alto |
| Clave maestra, clave de la base, del correo y del equipo | `~/.uni-mas/claves.properties`, fuera del proyecto y de OneDrive | Crítico |
| Pedidos (prenda, talla, piezas, fecha) | `pedido` | Medio: sin nombre; solo apuntan al id del cliente |
| Productos, tallas, colores | Resto de tablas | Público |

## 3. Cómo está hoy (versión 1)

Comprobado el 2026-12-29. En la base real solo se leyeron conteos y formato, nunca el contenido.

**Bien**
- `Cifrador`: AES-256-GCM. Los 4 clientes de la base real están cifrados; ninguno legible.
- La clave no está en el código ni en git, y el archivo que la guarda está ignorado.
- El código de acceso sale de un generador seguro, vale 10 minutos, sirve una vez y admite 5 intentos. La respuesta no revela si un correo es cliente.
- La conexión con la base va cifrada (`sslmode=require`).

**Por mejorar** (así estaba el 2026-12-29). Resueltos el 2026-12-30: 1, 8, 9, 11 y 12. Los puntos 3 a 7 quedan resueltos al migrar. El 10 tiene su SQL listo (`backend/sql/usuario-app.sql`), sin aplicar.

| # | Hueco | Riesgo | Prioridad |
|---|---|---|---|
| 1 | El archivo con la clave maestra y la contraseña de la base está dentro de una carpeta de **OneDrive** | Las dos llaves pueden estar copiadas en la nube, juntas. Es lo único que hace falta para leer todo | **Alta** |
| 2 | ~~`backend-viejo/config/` guarda otra copia de la configuración~~ Carpeta enviada a la Papelera el 2026-12-30 | Falta vaciar la Papelera del equipo y la de OneDrive | Media |
| 3 | El mismo texto da siempre el mismo cifrado | Quien vea la base sabe qué filas tienen datos iguales | Media |
| 4 | Una sola clave, sin identificador | No se puede cambiar sin detener y volver a cifrar todo | Media |
| 5 | El cifrado no sabe a qué campo pertenece | Quien pueda escribir en la base puede pasar un correo cifrado al campo de dirección, y se aceptaría | Media |
| 6 | El correo se compara tal como se escribe | `Ana@…` y `ana@…` se vuelven dos clientes, y quien cambie una mayúscula no encuentra sus cotizaciones | Media |
| 7 | Un valor sin cifrar se acepta en silencio | Una fila en texto normal pasaría inadvertida | Media |
| 8 | `sslmode=require` cifra, pero no confirma que el servidor sea el de Neon | Permite suplantarlo en una red hostil | Media |
| 9 | El correo pide cifrado (STARTTLS), pero no lo exige | Si el servidor no lo ofrece, saldría sin cifrar | Media |
| 10 | La app entra a la base como dueña (`neondb_owner`) | Un fallo de la app podría borrar tablas | Media |
| 11 | Al fallar un envío se registra el error completo | El registro podría guardar una dirección de correo | Baja |
| 12 | No hay borrado de clientes en el panel | No se puede cumplir una cancelación desde la página | Media |

## 4. El modelo nuevo (versión 2)

Dos piezas con trabajos distintos:

1. **Cifrado al azar** para nombre, correo y dirección. Cada vez que se guarda sale un texto diferente, aunque el dato sea el mismo.
2. **Índice del correo**: una huella con clave (HMAC-SHA256), en una columna aparte, que permite encontrar al cliente sin descifrar a los demás. De la huella no se puede volver al correo.

```
correo que escribe el cliente
        │  quitar espacios y pasar a minúsculas
        ├── AES-256-GCM, IV al azar ──► cliente.correo         v2:k1:Base64(IV + cifrado + sello)
        └── HMAC con otra clave ──────► cliente.correo_indice  64 caracteres, único
```

**Reglas**

- Formato `v2:<id de clave>:<base64>`. El id dice con qué clave se abre y permite cambiarla.
- Cada campo usa una clave derivada propia: `HMAC(maestra, "v2|" + campo)`.
- El sello (AAD) incluye versión, clave y campo. Un dato alterado o movido de campo se rechaza.
- IV de 12 bytes de `SecureRandom`, nuevo en cada escritura. Nunca se repite ni se deriva del texto.
- La clave del índice es **otra**, no la de cifrado. Quien tenga solo una no obtiene lo de la otra.
- Buscar, siempre por `correo_indice`; nunca por `correo`.
- Terminada la migración, un valor sin `v2:` es un error, no un dato válido.
- Si falta una clave o no mide 32 bytes, el servidor no arranca.

**Límite que queda.** Quien pueda *escribir* en la base y además borrar filas aún podría copiar un correo con su índice de un cliente a otro. Se reduce con el usuario de permisos mínimos (sección 6).

### Código de referencia

Probado con Java 21: ida y vuelta con acentos, mismo texto con cifrado distinto, rechazo de datos alterados o movidos, cambio de clave e índice sin distinguir mayúsculas. Los textos más largos permitidos caben en las columnas actuales (dirección de 500 caracteres: 1 378 de 2 000).

```java
private Cipher aes(int modo, String id, String campo, byte[] iv) throws GeneralSecurityException {
    var maestra = claves.get(id);
    if (maestra == null) throw new IllegalStateException("Falta la clave " + id);
    var c = Cipher.getInstance("AES/GCM/NoPadding");
    c.init(modo, new SecretKeySpec(hmac(maestra, "v2|" + campo), "AES"), new GCMParameterSpec(128, iv));
    c.updateAAD(("v2|" + id + "|" + campo).getBytes(UTF_8));
    return c;
}

String cifrar(String campo, String texto) throws GeneralSecurityException {
    var iv = new byte[12];
    azar.nextBytes(iv);
    var datos = aes(Cipher.ENCRYPT_MODE, activa, campo, iv).doFinal(texto.getBytes(UTF_8));
    var todo = ByteBuffer.allocate(12 + datos.length).put(iv).put(datos).array();
    return "v2:" + activa + ":" + Base64.getEncoder().encodeToString(todo);
}

String descifrar(String campo, String valor) throws GeneralSecurityException {
    var p = valor.split(":", 3);
    var todo = Base64.getDecoder().decode(p[2]);
    var c = aes(Cipher.DECRYPT_MODE, p[1], campo, Arrays.copyOf(todo, 12));
    return new String(c.doFinal(todo, 12, todo.length - 12), UTF_8);
}

String indiceCorreo(String correo) throws GeneralSecurityException {
    var normal = correo.strip().toLowerCase(Locale.ROOT);
    return HexFormat.of().formatHex(hmac(claveIndice, "correo|" + normal));
}
```

Cambios en el proyecto: `Cifrador` (v2, sin dejar de leer v1), un convertidor por campo en lugar del único `CifradoConverter`, `Cliente` (columna `correoIndice`), `ClienteRepository.findByCorreoIndice`, y los tres usos de `findByCorreo` en `ApiController` y `MisCotizacionesController`.

## 5. Claves

| Clave | Para qué | Dónde |
|---|---|---|
| `app.cifrado.claves` = `k1:…,k2:…` | Cifrar y descifrar | Gestor de secretos del hosting. En tu equipo, **fuera de OneDrive** |
| `app.cifrado.activa` = `k1` | Con cuál se escribe | Configuración |
| `app.cifrado.indice` | Huella del correo | Gestor de secretos |
| `app.cifrado.clave` | Leer v1 mientras se migra | Se retira al final |

- **Crear una clave** (32 bytes al azar). El resultado es secreto: no se pega en chats, correos ni capturas.
  ```powershell
  $b = New-Object byte[] 32; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)
  ```
- **Respaldar** cada clave en dos lugares fuera del servidor, por ejemplo un gestor de contraseñas y una copia impresa guardada. **Si se pierde, los datos no se recuperan.**
- **Nunca** guardar la clave junto a un respaldo de la base.
- **Cambiarla** una vez al año, y de inmediato si alguien que la conocía deja el equipo o hay sospecha de fuga:
  1. agregar `k2` sin quitar `k1`; 2. poner `activa=k2`; 3. volver a cifrar las filas `v2:k1:`; 4. confirmar que no queda ninguna; 5. retirar `k1`, y conservarla mientras exista un respaldo que la use.
- Cambiar la clave del índice obliga a recalcular `correo_indice` de todos los clientes en la misma operación.

## 6. Alrededor del cifrado

**Mientras viajan**
- Página y API solo por HTTPS, con HSTS. Es requisito para publicar: el correo y el código los escribe el cliente en el navegador.
- Base: `sslmode=verify-full&sslfactory=org.postgresql.ssl.DefaultJavaSSLFactory`, para confirmar que el servidor es el de Neon.
- Correo: `mail.smtp.starttls.required=true` y `mail.smtp.ssl.checkserveridentity=true`.
- Un correo enviado ya no está protegido por este modelo. La notificación al equipo debería llevar el número de cotización y las prendas, y dejar la dirección para el panel. *Es una decisión del negocio.*

**Accesos**
- Un usuario de base solo para la app, con leer y escribir en las tablas que usa y sin permiso de borrar tablas. El dueño, solo para cambios de estructura.
- Clave del equipo de 16 caracteres o más, distinta de cualquier otra. Con más de una persona, un usuario para cada una.

**Apartado «Clientes»**
- Se conserva lo actual: respuesta idéntica exista o no el correo, límite por correo y por IP, y nada guardado en el navegador.
- En memoria, usar el índice del correo como llave en `codigos` y `envios`, y guardar la huella del código en lugar del código.
- Nunca poner el correo en direcciones web ni en registros.

**Registros:** anotar solo el tipo de error (`e.getClass().getSimpleName()`), no el mensaje completo.

**Respaldos:** contienen los datos cifrados; sirven solo con la clave. Neon guarda hoy 6 horas de historial en este proyecto. Hacer un respaldo antes de migrar y probar que se puede restaurar.

**Borrado:** botón en el panel del equipo para cancelar a un cliente: vaciar nombre, correo, dirección e índice, y conservar el pedido sin persona. Los respaldos lo eliminan al vencer.

## 7. Cómo pasar de v1 a v2 sin perder datos

**Hoy:** respaldar (paso 1) y arrancar una vez con `--app.cifrado.migrar=true`. `Arranque` hace los pasos 2 y 4 a 7 en una sola transacción. El índice queda único, pero admite vacío para los clientes que cancelan sus datos. El mismo comando sirve para cambiar de clave. Los pasos se conservan como explicación.

1. Respaldar: rama en Neon y copia de `app.cifrado.clave` fuera del equipo.
2. Agregar `correo_indice varchar(64)`, vacía por ahora.
3. Desplegar el `Cifrador` que **lee v1 y v2** y escribe v2.
4. Recorrer los clientes por lotes, dentro de transacciones: descifrar, normalizar el correo, cifrar en v2 y calcular el índice.
5. Si dos clientes quedan con el mismo correo (`Ana@` y `ana@`), detenerse y listar sus **id**. Unirlos a mano: mover los pedidos al más antiguo.
6. Comprobar: cero filas `v1:`, cero índices vacíos, todas se descifran, mismo número de clientes y pedidos.
7. Hacer `correo_indice` obligatorio y único, y quitar la unicidad de `correo`.
8. Pasada una semana sin problemas, retirar la lectura de v1 y su clave.

**Volver atrás:** hasta el paso 7, restaurar la rama del paso 1 y la versión anterior del servidor. Los pedidos recibidos en medio habría que copiarlos.

## 8. Pruebas que deben existir

- Ida y vuelta con acentos y con los textos más largos.
- El mismo correo guardado dos veces da cifrados distintos y el mismo índice.
- Dato alterado, movido de campo o con clave ausente: rechazo.
- `Ana@X` encuentra a `ana@x`, y no se crean dos clientes.
- Migración de una base con filas v1, v2 y un correo repetido.
- Ni la API pública ni los registros contienen un correo.

## 9. Si se filtra algo

| Se filtró | Hacer |
|---|---|
| Solo la base | Cambiar la contraseña de la base. Los datos siguen cifrados |
| Solo la clave de cifrado | Cambiarla (sección 5) y revisar los accesos |
| Base y clave | Tratar los datos como expuestos: cambiar ambas, avisar a los clientes y pedir asesoría legal sobre los avisos que exige la ley |
| Clave del equipo o del correo | Cambiarla y reiniciar el servidor, lo que cierra todas las sesiones |

## 10. Orden de trabajo

- **Fase A:** claves fuera de OneDrive (hecho). Falta: vaciar la Papelera (ahí está `backend-viejo/`), respaldar la clave maestra. Si la carpeta ya se sincronizó, cambiar además las contraseñas de la base y del correo.
- **Fase B, antes de publicar:** HTTPS, `verify-full`, STARTTLS obligatorio, correo en minúsculas, registros sin datos.
- **Fase C:** cifrado v2, índice, migración y pruebas.
- **Fase D:** usuario de permisos mínimos, borrado de clientes, primer cambio de clave de práctica.

## 11. Reglas para quien toque el código

1. No inventar criptografía: solo `javax.crypto` con lo descrito aquí.
2. No escribir claves, correos ni direcciones en código, pruebas, registros, capturas o commits.
3. Todo dato personal nuevo entra cifrado y se agrega a la tabla de la sección 2 y a la página de privacidad.
4. No buscar por una columna cifrada; usar su índice.
5. No probar con la base real. Las migraciones se ensayan primero en una rama con datos inventados.

Relacionado: `docs/plan-seguridad.md` y la página `/privacidad`.
