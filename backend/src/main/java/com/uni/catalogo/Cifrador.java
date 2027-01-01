package com.uni.catalogo;

import static java.nio.charset.StandardCharsets.UTF_8;

import java.nio.ByteBuffer;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Map;
import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Cifra datos personales con AES-256-GCM, versión 2 (docs/modelo-encriptacion.md): IV al azar en cada escritura, una clave
 * derivada por campo y un sello que ata el texto a su versión, clave y campo. Formato: v2:&lt;id de clave&gt;:&lt;base64&gt;.
 * Para buscar por correo se usa indice(), una huella con otra clave. Si se pierden las claves, los datos no se recuperan.
 */
@Component
public class Cifrador {
    private static final String V1 = "v1:";
    private static final String V2 = "v2:";

    private final Map<String, byte[]> claves = new HashMap<>();
    private final String activa;
    private final byte[] claveIndice;
    /** Solo para leer filas de la versión 1 mientras se migran; nula cuando ya no hace falta. */
    private final byte[] claveV1;
    private final SecureRandom azar = new SecureRandom();

    public Cifrador(@Value("${app.cifrado.claves}") String lista, @Value("${app.cifrado.activa}") String activa,
                    @Value("${app.cifrado.indice}") String indice, @Value("${app.cifrado.clave:}") String v1) {
        for (var par : lista.split(",")) {
            var p = par.strip().split(":", 2);
            if (p.length != 2 || !p[0].matches("\\w+")) throw new IllegalStateException("app.cifrado.claves: se espera id:clave");
            claves.put(p[0], clave("app.cifrado.claves " + p[0], p[1]));
        }
        this.activa = activa.strip();
        if (!claves.containsKey(this.activa)) throw new IllegalStateException("app.cifrado.activa no está en app.cifrado.claves");
        claveIndice = clave("app.cifrado.indice", indice);
        if (claves.values().stream().anyMatch(c -> Arrays.equals(c, claveIndice))) {
            throw new IllegalStateException("app.cifrado.indice debe ser distinta de las claves de cifrado");
        }
        claveV1 = v1.isBlank() ? null : clave("app.cifrado.clave", v1);
    }

    // Los mensajes nunca llevan el valor.
    private static byte[] clave(String nombre, String base64) {
        byte[] b;
        try {
            b = Base64.getDecoder().decode(base64.strip());
        } catch (IllegalArgumentException e) {
            throw new IllegalStateException(nombre + " no es base64 válido");
        }
        if (b.length != 32) throw new IllegalStateException(nombre + " debe tener 32 bytes en base64");
        return b;
    }

    public String cifrar(String campo, String texto) {
        if (texto == null) return null;
        try {
            var iv = new byte[12];
            azar.nextBytes(iv);
            var datos = aes(Cipher.ENCRYPT_MODE, activa, campo, iv).doFinal(texto.getBytes(UTF_8));
            return V2 + activa + ":" + Base64.getEncoder().encodeToString(
                    ByteBuffer.allocate(iv.length + datos.length).put(iv).put(datos).array());
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("No se pudo cifrar", e);
        }
    }

    /** Un valor sin cifrar es un error: las filas antiguas las convierte la migración (ver Arranque). */
    public String descifrar(String campo, String valor) {
        if (valor == null) return null;
        try {
            if (valor.startsWith(V1)) return descifrarV1(valor);
            var p = valor.split(":", 3);
            if (!valor.startsWith(V2) || p.length != 3) throw new IllegalStateException("Hay un dato sin cifrar en " + campo);
            var todo = Base64.getDecoder().decode(p[2]);
            return new String(aes(Cipher.DECRYPT_MODE, p[1], campo, Arrays.copyOf(todo, 12)).doFinal(todo, 12, todo.length - 12), UTF_8);
        } catch (GeneralSecurityException | IllegalArgumentException e) {
            throw new IllegalStateException("No se pudo descifrar " + campo + ": dato alterado o clave distinta");
        }
    }

    /** Huella del correo para buscarlo y mantenerlo único sin descifrar a los demás. No distingue mayúsculas. */
    public String indice(String correo) {
        return HexFormat.of().formatHex(hmac(claveIndice, "correo|" + normalizar(correo)));
    }

    /** Huella de un código de acceso: en memoria no queda el código. */
    public byte[] huellaCodigo(String indice, String codigo) {
        return hmac(claveIndice, "codigo|" + indice + "|" + codigo);
    }

    public static String normalizar(String correo) {
        return correo.strip().toLowerCase(Locale.ROOT);
    }

    /** Cifrado con la versión y la clave vigentes. */
    public boolean alDia(String valor) {
        return valor != null && valor.startsWith(V2 + activa + ":");
    }

    public static boolean esCifrado(String valor) {
        return valor != null && (valor.startsWith(V1) || valor.startsWith(V2));
    }

    private Cipher aes(int modo, String id, String campo, byte[] iv) throws GeneralSecurityException {
        var maestra = claves.get(id);
        if (maestra == null) throw new IllegalStateException("Falta la clave de cifrado " + id);
        var c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(modo, new SecretKeySpec(hmac(maestra, "v2|" + campo), "AES"), new GCMParameterSpec(128, iv));
        c.updateAAD(("v2|" + id + "|" + campo).getBytes(UTF_8));
        return c;
    }

    private String descifrarV1(String valor) throws GeneralSecurityException {
        if (claveV1 == null) throw new IllegalStateException("Hay datos de la versión 1 y falta app.cifrado.clave");
        var todo = Base64.getDecoder().decode(valor.substring(V1.length()));
        var c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE, new SecretKeySpec(hmac(claveV1, "aes"), "AES"), new GCMParameterSpec(128, todo, 0, 12));
        return new String(c.doFinal(todo, 12, todo.length - 12), UTF_8);
    }

    private static byte[] hmac(byte[] clave, String datos) {
        try {
            var mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(clave, "HmacSHA256"));
            return mac.doFinal(datos.getBytes(UTF_8));
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
