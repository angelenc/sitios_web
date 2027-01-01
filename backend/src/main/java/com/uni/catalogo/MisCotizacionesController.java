package com.uni.catalogo;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/**
 * Panel público «Clientes»: cada cliente ve solo sus cotizaciones y pedidos, tras demostrar que el correo es suyo con un
 * código de 6 dígitos que se le envía. Los endpoints son públicos (ver Seguridad) y no revelan si un correo existe.
 * shortcut: los códigos viven en memoria (se pierden al reiniciar y no sirven con más de un servidor); con varias
 * instancias, guardarlos en la base o en Redis.
 */
@RestController
@RequestMapping("/api/mis-cotizaciones")
public class MisCotizacionesController {
    public record PideCodigo(@NotBlank @Email @Size(max = 100) String correo) {}

    public record Consulta(@NotBlank @Email @Size(max = 100) String correo, @NotBlank @Pattern(regexp = "\\d{6}") String codigo) {}

    public record Linea(String color, Integer cantidad) {}

    public record Cotizacion(Long id, String tipo, String producto, String talla, int piezas, BigDecimal total,
                             Instant fecha, List<Linea> lineas) {}

    public record Resultado(String nombre, List<Cotizacion> cotizaciones) {}

    /** huella: Cifrador.huellaCodigo; el código no se guarda. */
    private record Pendiente(byte[] huella, Instant vence, int intentos) {}

    private static final Duration VIGENCIA = Duration.ofMinutes(10);
    private static final Duration ENTRE_ENVIOS = Duration.ofSeconds(60);
    private static final int MAX_INTENTOS = 5;
    private static final Duration VENTANA_ENVIOS = Duration.ofHours(1);
    private static final int MAX_ENVIOS = 5;

    /** Por la huella del correo, como `envios`: en memoria no quedan correos. */
    private final Map<String, Pendiente> codigos = new ConcurrentHashMap<>();
    // shortcut: el freno de envíos vive en memoria; se pierde al reiniciar y no sirve con varios servidores.
    // Aparte de `codigos` para que agotar los intentos no lo borre. Solo se toca desde puedeEnviar.
    private final Map<String, List<Instant>> envios = new HashMap<>();
    private final SecureRandom azar = new SecureRandom();
    private final ClienteRepository clientes;
    private final PedidoRepository pedidos;
    private final CotizacionCorreoService correo;
    private final Cifrador cifrador;

    public MisCotizacionesController(ClienteRepository clientes, PedidoRepository pedidos, CotizacionCorreoService correo,
                                     Cifrador cifrador) {
        this.clientes = clientes;
        this.pedidos = pedidos;
        this.correo = correo;
        this.cifrador = cifrador;
    }

    /** Siempre 204, exista o no el correo: así nadie averigua quién es cliente. */
    @PostMapping("/codigo")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void pedirCodigo(@Valid @RequestBody PideCodigo p) {
        var clave = cifrador.indice(p.correo());
        // Se cuenta también a quien no es cliente, para que el freno no delate nada.
        if (!puedeEnviar(clave) || clientes.findByCorreoIndice(clave).isEmpty()) return;
        var codigo = String.format("%06d", azar.nextInt(1_000_000));
        codigos.values().removeIf(c -> c.vence().isBefore(Instant.now()));
        codigos.put(clave, new Pendiente(cifrador.huellaCodigo(clave, codigo), Instant.now().plus(VIGENCIA), 0));
        correo.enviarCodigo(p.correo(), codigo);
    }

    /** Un envío por minuto y cinco por hora para cada correo; si se permite, lo anota. */
    private synchronized boolean puedeEnviar(String clave) {
        var ahora = Instant.now();
        envios.values().removeIf(lista -> {
            lista.removeIf(t -> t.isBefore(ahora.minus(VENTANA_ENVIOS)));
            return lista.isEmpty();
        });
        var lista = envios.computeIfAbsent(clave, k -> new ArrayList<>());
        if (lista.size() >= MAX_ENVIOS
                || (!lista.isEmpty() && lista.get(lista.size() - 1).plus(ENTRE_ENVIOS).isAfter(ahora))) return false;
        lista.add(ahora);
        return true;
    }

    @PostMapping
    Resultado consultar(@Valid @RequestBody Consulta c) {
        var clave = cifrador.indice(c.correo());
        if (!acierta(clave, c.codigo())) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Código incorrecto o vencido");
        var cliente = clientes.findByCorreoIndice(clave)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Código incorrecto o vencido"));
        var lineas = pedidos.findByClienteIdOrderByFechaDesc(cliente.id).stream()
                .collect(Collectors.groupingBy(p -> p.cotizacion != null ? p.cotizacion : p.id));
        var lista = lineas.values().stream().map(MisCotizacionesController::agrupar)
                .sorted((a, b) -> b.fecha().compareTo(a.fecha())).toList();
        return new Resultado(cliente.nombre, lista);
    }

    /** Gasta un intento, o el código si acierta. compute es atómico: una ráfaga en paralelo no consigue intentos de más. */
    private boolean acierta(String clave, String codigo) {
        var bien = new boolean[1];
        codigos.computeIfPresent(clave, (k, p) -> {
            if (p.vence().isBefore(Instant.now())) return null;
            bien[0] = MessageDigest.isEqual(p.huella(), cifrador.huellaCodigo(clave, codigo));
            if (bien[0] || p.intentos() + 1 >= MAX_INTENTOS) return null;
            return new Pendiente(p.huella(), p.vence(), p.intentos() + 1);
        });
        return bien[0];
    }

    private static Cotizacion agrupar(List<Pedido> filas) {
        var p = filas.get(0);
        var piezas = filas.stream().mapToInt(f -> f.cantidad == null ? 1 : f.cantidad).sum();
        var total = p.precioUnitario == null ? null : p.precioUnitario.multiply(BigDecimal.valueOf(piezas));
        return new Cotizacion(p.cotizacion != null ? p.cotizacion : p.id, p.tipo == null ? "cotizacion" : p.tipo,
                p.producto.nombre, p.textoTalla(), piezas, total, p.fecha,
                filas.stream().map(f -> new Linea(f.color.nombre, f.cantidad)).toList());
    }
}
