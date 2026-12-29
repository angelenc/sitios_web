package com.uni.catalogo;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/**
 * Sesiones del equipo: token al azar con vencimiento fijo.
 * shortcut: en memoria; un reinicio cierra las sesiones y no sirve con varios servidores (usar la base o Redis).
 */
@Component
public class SesionesEquipo {
    public record Sesion(String token, Instant vence) {}

    private static final Duration DURACION = Duration.ofHours(8);

    private final Map<String, Instant> sesiones = new ConcurrentHashMap<>();
    private final SecureRandom azar = new SecureRandom();

    public Sesion crear() {
        var ahora = Instant.now();
        sesiones.values().removeIf(v -> !v.isAfter(ahora));
        var bytes = new byte[32];
        azar.nextBytes(bytes);
        var sesion = new Sesion(Base64.getUrlEncoder().withoutPadding().encodeToString(bytes), ahora.plus(DURACION));
        sesiones.put(sesion.token(), sesion.vence());
        return sesion;
    }

    public boolean validar(String token) {
        var vence = sesiones.get(token);
        return vence != null && vence.isAfter(Instant.now());
    }

    public void cerrar(String token) {
        sesiones.remove(token);
    }
}
