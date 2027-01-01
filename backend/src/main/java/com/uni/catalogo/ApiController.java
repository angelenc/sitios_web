package com.uni.catalogo;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class ApiController {
    /** Piezas de un color dentro de la solicitud. */
    public record Linea(@NotBlank @Size(max = 50) String color, @NotNull @Min(1) @Max(1000) Integer cantidad) {}

    /** Una solicitud: una prenda en una talla, repartida en una o más líneas de color ("10 naranjas de 32"). */
    public record NuevoPedido(
            @NotBlank @Size(max = 50) String producto, // slug
            @NotNull @Size(max = 50) String talla, // «32», «M» o «32 / M»; vacía en las gorras
            @NotEmpty @Size(max = 20) List<@Valid Linea> lineas,
            @NotNull @Valid Cliente cliente,
            @Pattern(regexp = "cotizacion|pedido") String tipo) {} // sin tipo = cotizacion

    public record LineaRespuesta(String color, Integer cantidad) {}

    /** id = número de cotización; cantidad = piezas de toda la solicitud. */
    public record PedidoRespuesta(Long id, String tipo, String producto, String talla, Integer cantidad, BigDecimal total,
                                  Instant fecha, List<LineaRespuesta> lineas, boolean correoEnviado) {}

    /** Tope de piezas por solicitud (el mismo que ya tenía una sola línea). */
    private static final int MAX_PIEZAS = 1000;

    private final ClienteRepository clientes;
    private final ProductoRepository productos;
    private final ImagenRepository imagenes;
    private final PedidoRepository pedidos;

    private final CotizacionCorreoService correo;

    private final TransactionTemplate transaccion;

    private final Cifrador cifrador;

    public ApiController(ClienteRepository clientes, ProductoRepository productos, ImagenRepository imagenes,
                         PedidoRepository pedidos, CotizacionCorreoService correo, TransactionTemplate transaccion,
                         Cifrador cifrador) {
        this.clientes = clientes;
        this.productos = productos;
        this.imagenes = imagenes;
        this.pedidos = pedidos;
        this.correo = correo;
        this.transaccion = transaccion;
        this.cifrador = cifrador;
    }

    @GetMapping("/clientes")
    List<Cliente> clientes() {
        return clientes.findByCorreoIndiceNotNullOrderById();
    }

    /** Registro manual desde la sección de clientes; si el correo ya existe devuelve el que hay. */
    @PostMapping("/clientes")
    @ResponseStatus(HttpStatus.CREATED)
    Cliente cliente(@Valid @RequestBody Cliente datos) {
        return buscarOCrear(datos);
    }

    /** Cancelación de datos personales: el pedido se conserva, sin la persona. No se puede deshacer. */
    @DeleteMapping("/clientes/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void cancelar(@PathVariable Long id) {
        if (clientes.cancelar(id) == 0) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Cliente no existe");
    }

    @GetMapping("/productos")
    List<Producto> productos() {
        return productos.findAll(Sort.by("id"));
    }

    /** Un producto con su precio y descuento: lo usa el panel de compra de la página. */
    @GetMapping("/productos/{slug}")
    Producto producto(@PathVariable String slug) {
        return productos.findBySlug(slug)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Producto no existe"));
    }

    /** Imagen que se muestra por defecto al elegir un color de un producto. */
    @GetMapping("/productos/{slug}/imagen")
    Imagen imagen(@PathVariable String slug, @RequestParam String color) {
        // Si ese color no tiene foto propia, se muestra la del producto (color "Original").
        return imagenes.findFirstByProductoSlugAndColorNombreOrderByPorDefectoDesc(slug, color)
                .or(() -> imagenes.findFirstByProductoSlugAndColorNombreOrderByPorDefectoDesc(slug, "Original"))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Sin imagen para ese color"));
    }

    @GetMapping("/pedidos")
    List<Pedido> pedidos() {
        return pedidos.findAll(Sort.by("fecha").descending());
    }

    /** Registra la solicitud (una fila por color) y crea el cliente si su correo es nuevo. */
    @PostMapping("/pedidos")
    @ResponseStatus(HttpStatus.CREATED)
    PedidoRespuesta pedir(@Valid @RequestBody NuevoPedido n) {
        // El correo se envía ya confirmado el guardado: un SMTP lento no retiene la conexión a la base.
        var guardados = transaccion.execute(estado -> guardar(n));
        var correoEnviado = correo.enviar(guardados);
        // Endpoint público: no se devuelve el cliente, para no revelar datos de quien ya existe con ese correo.
        var primero = guardados.get(0);
        return new PedidoRespuesta(primero.id, primero.tipo, primero.producto.nombre, primero.textoTalla(),
                piezas(guardados), total(guardados), primero.fecha,
                guardados.stream().map(p -> new LineaRespuesta(p.color.nombre, p.cantidad)).toList(), correoEnviado);
    }

    private List<Pedido> guardar(NuevoPedido n) {
        var producto = productos.findBySlug(n.producto())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Producto no existe"));
        // La talla y cada color deben ser de los que ofrece ese producto.
        // Las prendas sin tallas (gorras) ignoran lo que llegue.
        var tallas = producto.tallas.isEmpty() ? List.<Talla>of() : Arrays.stream(n.talla().split(" / ", -1))
                .map(nombre -> producto.tallas.stream().filter(t -> t.nombre.equals(nombre)).findFirst()
                        .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Talla no disponible")))
                .toList();
        if (tallas.size() > 2 || tallas.size() == 2 && !(esNumero(tallas.get(0)) && !esNumero(tallas.get(1)))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Elige un número, una letra o ambos");
        }
        // Un mismo color repetido suma sus piezas.
        var porColor = new LinkedHashMap<String, Integer>();
        n.lineas().forEach(l -> porColor.merge(l.color(), l.cantidad(), Integer::sum));
        if (porColor.values().stream().mapToInt(Integer::intValue).sum() > MAX_PIEZAS) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Máximo " + MAX_PIEZAS + " piezas por solicitud");
        }
        var cliente = buscarOCrear(n.cliente());

        var tipo = n.tipo() == null ? "cotizacion" : n.tipo();
        var guardados = new ArrayList<Pedido>();
        for (var linea : porColor.entrySet()) {
            var p = new Pedido();
            p.producto = producto;
            p.talla = tallas.isEmpty() ? null : tallas.get(0);
            p.tamano = tallas.size() == 2 ? tallas.get(1) : null;
            p.cliente = cliente;
            p.color = producto.colores.stream().filter(c -> c.nombre.equals(linea.getKey())).findFirst()
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Color no disponible"));
            p.tipo = tipo;
            p.cantidad = linea.getValue();
            p.precioUnitario = producto.precioFinal(); // lo calcula el servidor, nunca viene del navegador
            pedidos.save(p);
            if (guardados.isEmpty()) p.cotizacion = p.id; // el id de la primera línea es el número de cotización
            else p.cotizacion = guardados.get(0).id;
            guardados.add(p);
        }
        return guardados;
    }

    private static boolean esNumero(Talla t) {
        return Character.isDigit(t.nombre.charAt(0));
    }

    private static int piezas(List<Pedido> lineas) {
        return lineas.stream().mapToInt(p -> p.cantidad).sum();
    }

    private static BigDecimal total(List<Pedido> lineas) {
        var precio = lineas.get(0).precioUnitario;
        return precio == null ? null : precio.multiply(BigDecimal.valueOf(piezas(lineas)));
    }

    private Cliente buscarOCrear(Cliente datos) {
        return clientes.findByCorreoIndice(cifrador.indice(datos.correo)).orElseGet(() -> clientes.save(nuevo(datos)));
    }

    // Copia solo los datos del formulario: un id enviado por el cliente no debe sobrescribir filas.
    private Cliente nuevo(Cliente d) {
        var c = new Cliente();
        c.nombre = d.nombre;
        c.correo = Cifrador.normalizar(d.correo);
        c.correoIndice = cifrador.indice(d.correo);
        c.direccion = d.direccion;
        return c;
    }
}
