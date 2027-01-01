package com.uni.catalogo;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.DefaultCorsProcessor;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Límite de peticiones por IP (ventana fija), antes de Spring Security: envíos públicos y fallos de la clave del equipo.
 * shortcut: contadores en memoria, por servidor. Detrás de un proxy, getRemoteAddr() es la IP del proxy: configurar
 * `server.forward-headers-strategy` según el hosting para que llegue la del visitante.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class LimitePeticiones extends OncePerRequestFilter {
    private static final Logger log = LoggerFactory.getLogger(LimitePeticiones.class);

    private record Limite(int maximo, Duration ventana) {}

    private record Cuenta(long fin, int total) {}

    private static final Limite PEDIDOS = new Limite(10, Duration.ofHours(1));
    private static final Limite CODIGOS = new Limite(5, Duration.ofHours(1));
    private static final Limite CONSULTAS = new Limite(30, Duration.ofHours(1));
    /** La página pide el catálogo una vez por carga; frena a quien quiera saturar la base. */
    private static final Limite LECTURAS = new Limite(120, Duration.ofMinutes(1));
    private static final Limite FALLOS_CLAVE = new Limite(5, Duration.ofMinutes(15));
    private static final long MAX_CUERPO = 64 * 1024;
    /** Cada cuántas peticiones se borran las cuentas vencidas. */
    private static final int PURGA_CADA = 500;

    private final Map<String, Cuenta> cuentas = new ConcurrentHashMap<>();
    private final AtomicLong peticiones = new AtomicLong();
    private final CorsConfigurationSource cors;

    public LimitePeticiones(@Qualifier("corsConfigurationSource") CorsConfigurationSource cors) {
        this.cors = cors;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain cadena)
            throws ServletException, IOException {
        if (req.getMethod().equals("OPTIONS")) { // el preflight de CORS no lleva clave ni hace nada
            cadena.doFilter(req, res);
            return;
        }
        // Sin Content-Length («chunked») no se sabe el tamaño: no se acepta. Los navegadores siempre lo mandan.
        if (req.getHeader("Transfer-Encoding") != null) {
            if (conCors(req, res)) res.setStatus(HttpServletResponse.SC_LENGTH_REQUIRED);
            return;
        }
        if (req.getMethod().equals("POST") && req.getContentLengthLong() > MAX_CUERPO) {
            if (conCors(req, res)) res.setStatus(HttpServletResponse.SC_REQUEST_ENTITY_TOO_LARGE);
            return;
        }
        var ahora = System.currentTimeMillis();
        if (peticiones.incrementAndGet() % PURGA_CADA == 0) cuentas.values().removeIf(c -> c.fin() <= ahora);

        var ip = req.getRemoteAddr();
        var ruta = req.getServletPath(); // ya decodificada: /api/pedid%6Fs también cuenta
        var post = req.getMethod().equals("POST");
        var limite = !post ? null : switch (ruta) {
            case "/api/pedidos" -> PEDIDOS;
            case "/api/mis-cotizaciones/codigo" -> CODIGOS;
            case "/api/mis-cotizaciones" -> CONSULTAS;
            default -> null;
        };
        var lectura = req.getMethod().equals("GET") && (ruta.equals("/api/productos") || ruta.startsWith("/api/productos/"));
        if (lectura) limite = LECTURAS;
        var publica = limite != null;
        // Intento de clave: iniciar sesión o entrar con token a una ruta privada. En las públicas no cuenta: ahí un token
        // malo se ignora (nunca da 401), así que no sirven para probar nada.
        var conClave = !publica
                && (req.getHeader("Authorization") != null || post && ruta.equals("/api/equipo/sesion"));

        var claveFallos = "clave " + ip;
        var fallos = cuentas.get(claveFallos);
        if (!publica && fallos != null && fallos.fin() > ahora && fallos.total() >= FALLOS_CLAVE.maximo()) {
            rechazar(req, res, fallos.fin() - ahora);
            return;
        }
        if (limite != null) {
            var cuenta = sumar((lectura ? "lectura" : ruta) + " " + ip, limite, ahora);
            if (cuenta.total() > limite.maximo()) {
                if (cuenta.total() == limite.maximo() + 1) log.warn("ALERTA límite de peticiones alcanzado en {}", lectura ? "/api/productos" : ruta);
                rechazar(req, res, cuenta.fin() - ahora);
                return;
            }
        }
        if (!conClave) {
            cadena.doFilter(req, res);
            return;
        }
        // Se aparta el intento antes de comprobar la clave (si no, una ráfaga en paralelo pasaría entera) y se devuelve si no fue 401.
        if (sumar(claveFallos, FALLOS_CLAVE, ahora).total() > FALLOS_CLAVE.maximo()) {
            rechazar(req, res, FALLOS_CLAVE.ventana().toMillis());
            return;
        }
        cadena.doFilter(req, res);
        if (res.getStatus() != HttpServletResponse.SC_UNAUTHORIZED) {
            cuentas.computeIfPresent(claveFallos, (k, c) -> c.total() <= 1 ? null : new Cuenta(c.fin(), c.total() - 1));
        } else if (cuentas.get(claveFallos) instanceof Cuenta c && c.total() == FALLOS_CLAVE.maximo()) {
            log.warn("ALERTA acceso del equipo bloqueado 15 minutos para una dirección: {} fallos", c.total()); // sin la IP
        }
    }

    private Cuenta sumar(String clave, Limite limite, long ahora) {
        return cuentas.compute(clave, (k, c) -> c == null || c.fin() <= ahora
                ? new Cuenta(ahora + limite.ventana().toMillis(), 1)
                : new Cuenta(c.fin(), c.total() + 1));
    }

    private void rechazar(HttpServletRequest req, HttpServletResponse res, long esperaMs) throws IOException {
        if (!conCors(req, res)) return;
        res.setStatus(429);
        res.setHeader("Retry-After", String.valueOf((esperaMs + 999) / 1000));
    }

    // Se responde antes de Spring Security, así que las cabeceras CORS se ponen aquí; sin ellas el navegador no ve la
    // respuesta. Falso = origen no permitido (ya quedó el 403).
    private boolean conCors(HttpServletRequest req, HttpServletResponse res) throws IOException {
        var config = cors.getCorsConfiguration(req);
        return config == null || new DefaultCorsProcessor().processRequest(config, req, res);
    }
}
