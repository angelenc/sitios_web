package com.uni.catalogo;

import static java.nio.charset.StandardCharsets.UTF_8;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.nio.ByteBuffer;
import java.util.Arrays;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/** Cifrado v2, cambio de clave y migración, con claves y datos inventados. */
class CifradoTest {
    private static final String V1 = clave(9), K1 = clave(1), K2 = clave(2), INDICE = clave(3);
    private final Cifrador c = new Cifrador("k1:" + K1, "k1", INDICE, V1);

    private static String clave(int n) {
        var b = new byte[32];
        Arrays.fill(b, (byte) n);
        return Base64.getEncoder().encodeToString(b);
    }

    @Test
    void vaYVuelveConAcentosYCabeEnLaColumna() {
        var direccion = "Ñandú é ".repeat(63).substring(0, 500);
        var cifrado = c.cifrar("direccion", direccion);
        assertThat(cifrado).startsWith("v2:k1:").hasSizeLessThanOrEqualTo(2000);
        assertThat(c.descifrar("direccion", cifrado)).isEqualTo(direccion);
        assertThat(c.cifrar("nombre", "ñ".repeat(200))).hasSizeLessThanOrEqualTo(1000);
    }

    @Test
    void elMismoCorreoSeCifraDistintoYTieneElMismoIndice() {
        assertThat(c.cifrar("correo", "ana@x.example")).isNotEqualTo(c.cifrar("correo", "ana@x.example"));
        assertThat(c.indice(" Ana@X.example")).isEqualTo(c.indice("ana@x.example")).hasSize(64);
    }

    @Test
    void rechazaLoAlteradoMovidoOSinCifrar() {
        var v = c.cifrar("correo", "ana@x.example");
        var alterado = v.substring(0, 20) + (v.charAt(20) == 'A' ? 'B' : 'A') + v.substring(21);
        for (var malo : new String[] {alterado, "v2:k1:AAAA", "ana@x.example"})
            assertThatThrownBy(() -> c.descifrar("correo", malo)).isInstanceOf(IllegalStateException.class).hasMessageNotContaining("ana@");
        assertThatThrownBy(() -> c.descifrar("direccion", v)).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new Cifrador("k2:" + K2, "k2", INDICE, "").descifrar("correo", v)).hasMessageContaining("k1");
    }

    @Test
    void noArrancaConClavesMalas() {
        assertThatThrownBy(() -> new Cifrador("k1:corta", "k1", INDICE, "")).hasMessageNotContaining("corta");
        assertThatThrownBy(() -> new Cifrador("k1:" + K1, "k2", INDICE, "")).isInstanceOf(IllegalStateException.class);
        assertThatThrownBy(() -> new Cifrador("k1:" + K1, "k1", K1, "")).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void migraV1YTextoPlanoCambiaDeClaveYNoPierdeNada() throws Exception {
        try (var pg = EmbeddedPostgres.start()) {
            var jdbc = new JdbcTemplate(pg.getPostgresDatabase());
            var tx = new TransactionTemplate(new DataSourceTransactionManager(jdbc.getDataSource()));
            jdbc.execute("CREATE TABLE cliente (id bigserial PRIMARY KEY, nombre varchar(1000) NOT NULL, correo varchar(1000) NOT NULL UNIQUE, direccion varchar(2000) NOT NULL)");
            jdbc.update("INSERT INTO cliente (nombre, correo, direccion) VALUES (?, ?, ?)", v1("José Ñ"), v1("Jose@X.example"), v1("Calle 1, Ciudad"));
            jdbc.update("INSERT INTO cliente (nombre, correo, direccion) VALUES (?, ?, ?)", "Eva Ruiz", "eva@x.example", "Calle 2, Ciudad");

            assertThatThrownBy(() -> arranque(jdbc, tx, c, false)).hasMessageContaining("Faltan por migrar 2 de 2");

            // un correo repetido detiene todo y no cambia nada
            jdbc.update("INSERT INTO cliente (nombre, correo, direccion) VALUES (?, ?, ?)", v1("Otro"), v1("EVA@x.example"), v1("Calle 3, Ciudad"));
            var antes = jdbc.queryForList("SELECT * FROM cliente ORDER BY id");
            assertThatThrownBy(() -> arranque(jdbc, tx, c, true)).hasMessageContaining("[2, 3]").hasMessageNotContaining("@");
            assertThat(jdbc.queryForList("SELECT * FROM cliente ORDER BY id")).isEqualTo(antes);
            jdbc.update("DELETE FROM cliente WHERE id = 3");

            arranque(jdbc, tx, c, true);
            comprobar(jdbc, c, "k1");
            assertThatCode(() -> arranque(jdbc, tx, c, false)).doesNotThrowAnyException();

            var conK2 = new Cifrador("k1:" + K1 + ",k2:" + K2, "k2", INDICE, "");
            assertThatThrownBy(() -> arranque(jdbc, tx, conK2, false)).hasMessageContaining("Faltan por migrar 2");
            arranque(jdbc, tx, conK2, true);
            comprobar(jdbc, new Cifrador("k2:" + K2, "k2", INDICE, ""), "k2"); // k1 ya no hace falta
        }
    }

    private static void comprobar(JdbcTemplate jdbc, Cifrador c, String id) {
        var filas = jdbc.queryForList("SELECT * FROM cliente ORDER BY id");
        assertThat(filas).hasSize(2).allSatisfy(f -> assertThat((String) f.get("correo")).startsWith("v2:" + id + ":"));
        assertThat(c.descifrar("nombre", (String) filas.get(0).get("nombre"))).isEqualTo("José Ñ");
        assertThat(c.descifrar("correo", (String) filas.get(0).get("correo"))).isEqualTo("jose@x.example");
        assertThat(c.descifrar("direccion", (String) filas.get(1).get("direccion"))).isEqualTo("Calle 2, Ciudad");
        assertThat(filas.get(0).get("correo_indice")).isEqualTo(c.indice("JOSE@x.example"));
    }

    private static void arranque(JdbcTemplate jdbc, TransactionTemplate tx, Cifrador c, boolean migrar) {
        new Arranque(jdbc, c, null, null, null, tx, migrar, false).afterSingletonsInstantiated();
    }

    /** El cifrado de la versión 1, tal como lo escribía el código anterior. */
    private static String v1(String texto) throws Exception {
        var datos = texto.getBytes(UTF_8);
        var maestra = Base64.getDecoder().decode(V1);
        var iv = Arrays.copyOf(hmac(hmac(maestra, "iv".getBytes(UTF_8)), datos), 12);
        var aes = Cipher.getInstance("AES/GCM/NoPadding");
        aes.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(hmac(maestra, "aes".getBytes(UTF_8)), "AES"), new GCMParameterSpec(128, iv));
        var cifrado = aes.doFinal(datos);
        return "v1:" + Base64.getEncoder().encodeToString(ByteBuffer.allocate(12 + cifrado.length).put(iv).put(cifrado).array());
    }

    private static byte[] hmac(byte[] clave, byte[] datos) throws Exception {
        var mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(clave, "HmacSHA256"));
        return mac.doFinal(datos);
    }
}
