package com.uni.catalogo;

import static java.nio.charset.StandardCharsets.UTF_8;

import java.nio.ByteBuffer;
import java.security.GeneralSecurityException;
import java.util.Arrays;
import java.util.Base64;
import javax.crypto.Cipher;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * Cifra datos personales con AES-256-GCM. El IV sale de un HMAC del propio texto (estilo SIV), así que el
 * mismo texto da siempre el mismo cifrado: permite buscar por correo y mantener el correo único.
 * Límite conocido: quien lea la base puede ver qué filas tienen datos iguales, aunque no su contenido.
 * La clave maestra vive fuera de la base (app.cifrado.clave); si se pierde, los datos no se recuperan.
 */
@Component
public class Cifrador {
    private static final String PREFIJO = "v1:";

    private final SecretKeySpec claveAes;
    private final SecretKeySpec claveIv;

    public Cifrador(@Value("${app.cifrado.clave}") String claveBase64) {
        byte[] maestra = Base64.getDecoder().decode(claveBase64.trim());
        if (maestra.length != 32) {
            throw new IllegalStateException("app.cifrado.clave debe tener 32 bytes en base64");
        }
        var raiz = new SecretKeySpec(maestra, "HmacSHA256");
        claveAes = new SecretKeySpec(hmac(raiz, "aes".getBytes(UTF_8)), "AES");
        claveIv = new SecretKeySpec(hmac(raiz, "iv".getBytes(UTF_8)), "HmacSHA256");
    }

    public String cifrar(String texto) {
        if (texto == null) return null;
        try {
            byte[] datos = texto.getBytes(UTF_8);
            byte[] iv = Arrays.copyOf(hmac(claveIv, datos), 12);
            var cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, claveAes, new GCMParameterSpec(128, iv));
            byte[] cifrado = cipher.doFinal(datos);
            byte[] todo = ByteBuffer.allocate(iv.length + cifrado.length).put(iv).put(cifrado).array();
            return PREFIJO + Base64.getEncoder().encodeToString(todo);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("No se pudo cifrar", e);
        }
    }

    /** Un valor sin el prefijo es una fila antigua en texto plano: se devuelve tal cual hasta que Arranque la cifre. */
    public String descifrar(String valor) {
        if (!esCifrado(valor)) return valor;
        try {
            byte[] todo = Base64.getDecoder().decode(valor.substring(PREFIJO.length()));
            var cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, claveAes, new GCMParameterSpec(128, todo, 0, 12));
            return new String(cipher.doFinal(todo, 12, todo.length - 12), UTF_8);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException("No se pudo descifrar: ¿cambió app.cifrado.clave?", e);
        }
    }

    public boolean esCifrado(String valor) {
        return valor != null && valor.startsWith(PREFIJO);
    }

    private static byte[] hmac(SecretKeySpec clave, byte[] datos) {
        try {
            var mac = Mac.getInstance("HmacSHA256");
            mac.init(clave);
            return mac.doFinal(datos);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }
}
