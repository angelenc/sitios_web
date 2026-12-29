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
        "app.cifrado.clave=AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=", // solo para esta base temporal
        "app.admin.usuario=equipo", "app.admin.clave=clave-de-prueba",
        "app.correo-prueba=", "app.correo-servicio=servicio@correo.example",
        "app.cors.origenes=https://uni.example"})
class SeguridadTest {
    private static final EmbeddedPostgres PG = iniciar();

    @LocalServerPort int puerto;
    @Autowired JdbcTemplate jdbc;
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

    private String codigoEnviado() {
        var m = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(smtp, timeout(5000)).send(m.capture());
        return m.getValue().getText().replaceAll("(?s).*Tu código es (\\d{6}).*", "$1");
    }
}
