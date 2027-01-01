package com.uni.catalogo;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.after;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import jakarta.mail.Message;
import jakarta.mail.Multipart;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import java.io.IOException;
import java.net.InetAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/** Seguridad de punta a punta por HTTP. Cada prueba sale de su propia IP (127.0.0.x) para no compartir los límites. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        // claves solo para esta base temporal
        "app.cifrado.claves=k1:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=", "app.cifrado.indice=AQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQE=",
        "app.admin.usuario=equipo", "app.admin.clave=clave-de-prueba",
        "app.correo-prueba=", "app.correo-servicio=servicio@correo.example",
        "app.cors.origenes=https://uni.example"})
@org.junit.jupiter.api.extension.ExtendWith(org.springframework.boot.test.system.OutputCaptureExtension.class)
class SeguridadTest {
    private static final EmbeddedPostgres PG = iniciar();

    @LocalServerPort int puerto;
    @Autowired JdbcTemplate jdbc;
    @Autowired Cifrador cifrador;
    @MockitoBean JavaMailSender smtp;

    private static EmbeddedPostgres iniciar() {
        try {
            return EmbeddedPostgres.start();
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    @DynamicPropertySource
    static void base(DynamicPropertyRegistry r) {
        r.add("spring.datasource.url", () -> PG.getJdbcUrl("postgres", "postgres"));
        r.add("spring.datasource.username", () -> "postgres");
        r.add("spring.datasource.password", () -> "postgres");
    }

    @AfterAll
    static void apagar() throws IOException {
        PG.close();
    }

    @BeforeEach
    void correoFalso() {
        when(smtp.createMimeMessage()).thenAnswer(i -> new MimeMessage((Session) null));
    }

    private HttpResponse<String> pedir(int ip, String metodo, String ruta, String cuerpo, String... cabeceras) throws Exception {
        try (var http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1)
                .localAddress(InetAddress.getByName("127.0.0." + ip)).build()) {
            var p = HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + puerto + ruta))
                    .header("Content-Type", "application/json")
                    .method(metodo, HttpRequest.BodyPublishers.ofString(cuerpo));
            if (cabeceras.length > 0) p.headers(cabeceras);
            return http.send(p.build(), HttpResponse.BodyHandlers.ofString());
        }
    }

    private int post(int ip, String ruta, String cuerpo) throws Exception {
        return pedir(ip, "POST", ruta, cuerpo).statusCode();
    }

    private static String acceso(String clave) {
        return "{\"usuario\":\"equipo\",\"clave\":\"" + clave + "\"}";
    }

    private static String pedido(String correo) {
        return """
                {"producto":"polo-trimen","talla":"32","lineas":[{"color":"Azul","cantidad":2}],
                 "cliente":{"nombre":"Eva Ruiz","correo":"%s","direccion":"Calle Falsa 123"}}""".formatted(correo);
    }

    @Test
    void lasRutasPrivadasPidenSesion() throws Exception {
        assertThat(pedir(2, "GET", "/api/productos", "").statusCode()).isEqualTo(200);
        assertThat(pedir(2, "GET", "/api/clientes", "").statusCode()).isEqualTo(401);
        assertThat(pedir(2, "GET", "/api/pedidos", "").statusCode()).isEqualTo(401);
        assertThat(post(2, "/api/clientes", "{}")).isEqualTo(401);
        // HTTP Basic ya no existe, ni con la clave correcta
        assertThat(pedir(2, "GET", "/api/clientes", "", "Authorization",
                "Basic ZXF1aXBvOmNsYXZlLWRlLXBydWViYQ==").statusCode()).isEqualTo(401);
    }

    @Test
    void laSesionDelEquipoEntraYSeCierra() throws Exception {
        var sesion = pedir(3, "POST", "/api/equipo/sesion", acceso("clave-de-prueba"));
        assertThat(sesion.statusCode()).isEqualTo(200);
        var token = "Bearer " + sesion.body().replaceAll(".*\"token\":\"([^\"]+)\".*", "$1");
        assertThat(pedir(3, "GET", "/api/clientes", "", "Authorization", token).statusCode()).isEqualTo(200);
        assertThat(pedir(3, "POST", "/api/equipo/salir", "", "Authorization", token).statusCode()).isEqualTo(204);
        assertThat(pedir(3, "GET", "/api/clientes", "", "Authorization", token).statusCode()).isEqualTo(401);
    }

    @Test
    void cincoClavesMalasBloqueanLaIp() throws Exception {
        for (int i = 0; i < 5; i++) assertThat(post(4, "/api/equipo/sesion", acceso("mala"))).isEqualTo(401);
        var bloqueo = pedir(4, "POST", "/api/equipo/sesion", acceso("clave-de-prueba"));
        assertThat(bloqueo.statusCode()).isEqualTo(429);
        assertThat(bloqueo.headers().firstValue("Retry-After")).isPresent();
        assertThat(post(5, "/api/equipo/sesion", acceso("clave-de-prueba"))).isEqualTo(200); // otra IP no se bloquea
    }

    @Test
    void elPedidoOnceDeLaHoraSeRechaza() throws Exception {
        for (int i = 0; i < 10; i++) assertThat(post(6, "/api/pedidos", pedido("eva@correo.example"))).isEqualTo(201);
        assertThat(post(6, "/api/pedidos", pedido("eva@correo.example"))).isEqualTo(429);
    }

    @Test
    void elPedidoGuardaCifradoYAvisaAlServicioConPdf() throws Exception {
        var r = pedir(7, "POST", "/api/pedidos", pedido("cifrado@correo.example"));
        assertThat(r.statusCode()).isEqualTo(201);
        assertThat(r.body()).contains("\"correoEnviado\":true").doesNotContain("cifrado@correo.example");
        assertThat(jdbc.queryForList("SELECT correo || nombre || direccion FROM cliente", String.class))
                .noneMatch(t -> t.contains("@") || t.contains("Eva") || t.contains("Calle"));

        var enviado = ArgumentCaptor.forClass(MimeMessage.class);
        verify(smtp).send(enviado.capture());
        var m = enviado.getValue();
        assertThat(m.getRecipients(Message.RecipientType.TO)[0]).hasToString("servicio@correo.example");
        assertThat(m.getReplyTo()[0]).hasToString("cifrado@correo.example");
        m.saveChanges();
        var adjunto = ((Multipart) m.getContent()).getBodyPart(1);
        var pdf = adjunto.getInputStream().readAllBytes();
        assertThat(new String(pdf, 0, 5)).isEqualTo("%PDF-");
        assertThat(pdf.length).as("con la foto de la prenda").isGreaterThan(20_000);
    }

    @Test
    void elCodigoAbreSoloUnaVezLasCotizacionesDelCliente() throws Exception {
        post(8, "/api/pedidos", pedido("codigo@correo.example"));
        assertThat(post(8, "/api/mis-cotizaciones/codigo", "{\"correo\":\"codigo@correo.example\"}")).isEqualTo(204);
        var consulta = "{\"correo\":\"codigo@correo.example\",\"codigo\":\"" + codigoEnviado() + "\"}";
        var r = pedir(8, "POST", "/api/mis-cotizaciones", consulta);
        assertThat(r.statusCode()).isEqualTo(200);
        assertThat(r.body()).contains("Eva Ruiz", "Trimen");
        assertThat(post(8, "/api/mis-cotizaciones", consulta)).isEqualTo(401);
    }

    @Test
    void agotarLosIntentosNoPermitePedirOtroCodigoEnseguida() throws Exception {
        post(9, "/api/pedidos", pedido("fuerza@correo.example"));
        var pide = "{\"correo\":\"fuerza@correo.example\"}";
        post(9, "/api/mis-cotizaciones/codigo", pide);
        var bueno = codigoEnviado();
        var malo = bueno.equals("000000") ? "111111" : "000000";
        for (int i = 0; i < 5; i++)
            assertThat(post(9, "/api/mis-cotizaciones", "{\"correo\":\"fuerza@correo.example\",\"codigo\":\"" + malo + "\"}")).isEqualTo(401);
        assertThat(post(9, "/api/mis-cotizaciones", "{\"correo\":\"fuerza@correo.example\",\"codigo\":\"" + bueno + "\"}")).isEqualTo(401);
        post(9, "/api/mis-cotizaciones/codigo", pide);
        verify(smtp, after(500).times(1)).send(any(SimpleMailMessage.class));
    }

    @Test
    void pedirCodigoNoDelataQuienEsCliente() throws Exception {
        assertThat(post(10, "/api/mis-cotizaciones/codigo", "{\"correo\":\"nadie@correo.example\"}")).isEqualTo(204);
        verify(smtp, after(500).never()).send(any(SimpleMailMessage.class));
    }

    @Test
    void soloElDominioPropioPuedeLlamarALaApi() throws Exception {
        assertThat(preflight("https://uni.example").headers().firstValue("Access-Control-Allow-Origin")).hasValue("https://uni.example");
        assertThat(preflight("https://otro.example").statusCode()).isEqualTo(403);
        assertThat(preflight("http://localhost:4200").statusCode()).isEqualTo(403);
    }

    private HttpResponse<String> preflight(String origen) throws Exception {
        return pedir(11, "OPTIONS", "/api/pedidos", "", "Origin", origen, "Access-Control-Request-Method", "POST");
    }

    @Test
    void rechazaCuerposYCamposEnormes() throws Exception {
        assertThat(post(12, "/api/pedidos", " ".repeat(65 * 1024))).isEqualTo(413);
        assertThat(post(12, "/api/pedidos", pedido("a@correo.example").replace("polo-trimen", "x".repeat(51)))).isEqualTo(400);
    }

    @Test
    void respondeConCabecerasDeSeguridad() throws Exception {
        var h = pedir(13, "GET", "/api/productos", "").headers();
        assertThat(h.firstValue("X-Content-Type-Options")).hasValue("nosniff");
        assertThat(h.firstValue("Referrer-Policy")).hasValue("no-referrer");
        assertThat(h.firstValue("Content-Security-Policy")).hasValue("default-src 'none'; frame-ancestors 'none'");
    }

    @Test
    void elMismoCorreoConMayusculasEsElMismoCliente() throws Exception {
        assertThat(post(14, "/api/pedidos", pedido("mayus@correo.example"))).isEqualTo(201);
        assertThat(post(14, "/api/pedidos", pedido("Mayus@Correo.example"))).isEqualTo(201);
        var indice = cifrador.indice("mayus@correo.example");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM cliente WHERE correo_indice = ?", Integer.class, indice)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM pedido p JOIN cliente c ON c.id = p.cliente_id WHERE c.correo_indice = ?",
                Integer.class, indice)).isEqualTo(2);
    }

    @Test
    void unaRafagaEnParaleloNoConsigueIntentosDeMas() throws Exception {
        post(15, "/api/pedidos", pedido("rafaga@correo.example"));
        post(15, "/api/mis-cotizaciones/codigo", "{\"correo\":\"rafaga@correo.example\"}");
        var bueno = codigoEnviado();
        var malo = bueno.equals("000000") ? "111111" : "000000";
        var cuerpo = "{\"correo\":\"rafaga@correo.example\",\"codigo\":\"%s\"}";
        try (var hilos = java.util.concurrent.Executors.newFixedThreadPool(10)) {
            var tareas = new java.util.ArrayList<java.util.concurrent.Callable<Integer>>();
            for (int i = 0; i < 10; i++) tareas.add(() -> post(15, "/api/mis-cotizaciones", cuerpo.formatted(malo)));
            for (var f : hilos.invokeAll(tareas)) assertThat(f.get()).isEqualTo(401);
        }
        assertThat(post(15, "/api/mis-cotizaciones", cuerpo.formatted(bueno))).isEqualTo(401);
    }

    @Test
    void cancelarBorraLosDatosYConservaElPedido() throws Exception {
        post(16, "/api/pedidos", pedido("cancela@correo.example"));
        var id = jdbc.queryForObject("SELECT id FROM cliente WHERE correo_indice = ?", Long.class, cifrador.indice("cancela@correo.example"));
        assertThat(pedir(16, "DELETE", "/api/clientes/" + id, "").statusCode()).isEqualTo(401);
        var token = "Bearer " + pedir(16, "POST", "/api/equipo/sesion", acceso("clave-de-prueba")).body().replaceAll(".*\"token\":\"([^\"]+)\".*", "$1");
        assertThat(pedir(16, "DELETE", "/api/clientes/" + id, "", "Authorization", token).statusCode()).isEqualTo(204);
        assertThat(jdbc.queryForMap("SELECT nombre, correo, direccion, correo_indice FROM cliente WHERE id = ?", id).values()).containsOnlyNulls();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM pedido WHERE cliente_id = ?", Integer.class, id)).isEqualTo(1);
        assertThat(pedir(16, "GET", "/api/pedidos", "", "Authorization", token).statusCode()).isEqualTo(200);
        assertThat(pedir(16, "GET", "/api/clientes", "", "Authorization", token).body()).doesNotContain("\"id\":" + id + ",", "correoIndice");
        assertThat(pedir(16, "DELETE", "/api/clientes/" + id, "", "Authorization", token).statusCode()).isEqualTo(404);
    }

    @Test
    void frenaLasLecturasEnMasaYLosCuerposSinTamano() throws Exception {
        for (int i = 0; i < 120; i++) pedir(17, "GET", "/api/productos/no-existe", "");
        assertThat(pedir(17, "GET", "/api/productos/no-existe", "").statusCode()).isEqualTo(429);
        try (var http = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).localAddress(InetAddress.getByName("127.0.0.18")).build()) {
            var r = http.send(HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + puerto + "/api/pedidos")).header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofInputStream(() -> new java.io.ByteArrayInputStream("{}".getBytes()))).build(),
                    HttpResponse.BodyHandlers.ofString());
            assertThat(r.statusCode()).isEqualTo(411);
        }
    }

    @Test
    void unCorreoQueFallaNoDejaLaDireccionEnElRegistro(org.springframework.boot.test.system.CapturedOutput salida) throws Exception {
        org.mockito.Mockito.doThrow(new org.springframework.mail.MailSendException("rechazado secreto@correo.example")).when(smtp).send(any(MimeMessage.class));
        assertThat(post(19, "/api/pedidos", pedido("secreto@correo.example"))).isEqualTo(201);
        assertThat(salida.getAll()).contains("MailSendException").doesNotContain("secreto@correo.example");
    }

    /** sql/usuario-app.sql alcanza para lo que hace el servidor y para nada más. */
    @Test
    void elUsuarioDeLaBaseNoPuedeTocarTablasNiPrecios() throws Exception {
        try (var c = PG.getPostgresDatabase().getConnection(); var s = c.createStatement()) {
            s.execute("CREATE ROLE uni_app LOGIN");
            s.execute(java.nio.file.Files.readString(java.nio.file.Path.of("sql/usuario-app.sql")));
            s.execute("SET ROLE uni_app");
            s.execute("INSERT INTO cliente (nombre) VALUES (NULL)");
            s.execute("UPDATE pedido SET cotizacion = cotizacion");
            s.executeQuery("SELECT p.id FROM producto p JOIN producto_talla t ON t.producto_id = p.id JOIN imagen i ON i.producto_id = p.id").close();
            for (var prohibido : new String[] {"DROP TABLE cliente", "DELETE FROM cliente", "UPDATE producto SET precio = 1", "CREATE TABLE x (id int)",
                    "ALTER TABLE cliente ADD x int", "TRUNCATE pedido"})
                org.assertj.core.api.Assertions.assertThatThrownBy(() -> s.execute(prohibido)).as(prohibido).isInstanceOf(java.sql.SQLException.class);
        }
    }

    @Test
    void seAceptaNumeroLetraOAmbos() throws Exception {
        for (var talla : new String[] {"32", "M", "32 / M"}) {
            var r = pedir(20, "POST", "/api/pedidos", pedido("tallas@correo.example").replace("\"talla\":\"32\"", "\"talla\":\"" + talla + "\""));
            assertThat(r.statusCode()).as(talla).isEqualTo(201);
            assertThat(r.body()).contains("\"talla\":\"" + talla + "\"");
        }
        for (var mala : new String[] {"32 / 34", "M / 32", "M / G", "32 / ", "32 / M / G", "99"})
            assertThat(post(21, "/api/pedidos", pedido("tallas@correo.example").replace("\"talla\":\"32\"", "\"talla\":\"" + mala + "\""))).as(mala).isEqualTo(400);
        post(20, "/api/mis-cotizaciones/codigo", "{\"correo\":\"tallas@correo.example\"}");
        assertThat(pedir(20, "POST", "/api/mis-cotizaciones", "{\"correo\":\"tallas@correo.example\",\"codigo\":\"" + codigoEnviado() + "\"}").body())
                .contains("\"talla\":\"32 / M\"");
    }

    @Test
    void lasGorrasSePidenSinTalla() throws Exception {
        var gorra = pedido("gorra@correo.example").replace("polo-trimen", "gorra-moun").replace("\"talla\":\"32\"", "\"talla\":\"\"");
        var r = pedir(22, "POST", "/api/pedidos", gorra);
        assertThat(r.statusCode()).isEqualTo(201);
        assertThat(r.body()).contains("\"talla\":\"\"");
        // Una prenda con tallas la sigue exigiendo
        assertThat(post(22, "/api/pedidos", pedido("gorra@correo.example").replace("\"talla\":\"32\"", "\"talla\":\"\""))).isEqualTo(400);
    }

    private String codigoEnviado() {
        var m = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(smtp, timeout(5000)).send(m.capture());
        return m.getValue().getText().replaceAll("(?s).*Tu código es (\\d{6}).*", "$1");
    }
}
