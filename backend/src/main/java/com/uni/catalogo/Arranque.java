package com.uni.catalogo;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.SmartInitializingSingleton;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Al arrancar comprueba que todos los clientes estén cifrados con la clave vigente; si no, el servidor no arranca. Con
 * app.cifrado.migrar=true los convierte antes (versión 1, texto plano o una clave anterior), todo o nada. Respaldar primero.
 */
@Component
public class Arranque implements SmartInitializingSingleton {
    private static final Logger log = LoggerFactory.getLogger(Arranque.class);

    private static final List<String> CAMPOS = List.of("nombre", "correo", "direccion");

    private final TransactionTemplate transaccion;
    private final boolean migrar;
    private final boolean ejemplos;
    private final JdbcTemplate jdbc;
    private final Cifrador cifrador;
    private final ClienteRepository clientes;
    private final ProductoRepository productos;
    private final PedidoRepository pedidos;

    public Arranque(JdbcTemplate jdbc, Cifrador cifrador, ClienteRepository clientes,
                    ProductoRepository productos, PedidoRepository pedidos, TransactionTemplate transaccion,
                    @Value("${app.cifrado.migrar:false}") boolean migrar, @Value("${app.ejemplos:false}") boolean ejemplos) {
        this.transaccion = transaccion;
        this.migrar = migrar;
        this.ejemplos = ejemplos;
        this.jdbc = jdbc;
        this.cifrador = cifrador;
        this.clientes = clientes;
        this.productos = productos;
        this.pedidos = pedidos;
    }

    // Antes de abrir el puerto: nadie llega a un servidor a medio migrar
    @Override
    public void afterSingletonsInstantiated() {
        if (migrar) transaccion.executeWithoutResult(e -> migrar());
        comprobar();
        if (ejemplos) sembrar();
    }

    // JDBC directo: con JPA, una fila que se lee igual no cambia de valor y Hibernate no la reescribiría.
    private void migrar() {
        jdbc.execute("ALTER TABLE cliente ADD COLUMN IF NOT EXISTS correo_indice varchar(64)");
        for (var c : CAMPOS) jdbc.execute("ALTER TABLE cliente ALTER COLUMN " + c + " DROP NOT NULL"); // para poder cancelar datos
        jdbc.execute("ALTER TABLE IF EXISTS pedido ADD COLUMN IF NOT EXISTS tamano_id bigint REFERENCES talla"); // número y letra a la vez
        jdbc.execute("LOCK TABLE cliente IN EXCLUSIVE MODE");
        var filas = jdbc.queryForList("SELECT id, nombre, correo, direccion FROM cliente WHERE correo IS NOT NULL ORDER BY id");
        var porIndice = new LinkedHashMap<String, List<Object>>();
        for (var f : filas) porIndice.computeIfAbsent(cifrador.indice(claro(f, "correo")), k -> new ArrayList<>()).add(f.get("id"));
        var repetidos = porIndice.values().stream().filter(ids -> ids.size() > 1).toList();
        if (!repetidos.isEmpty()) throw new IllegalStateException("Clientes con el mismo correo; únelos a mano. Ids: " + repetidos);
        for (var f : filas) {
            var correo = Cifrador.normalizar(claro(f, "correo"));
            jdbc.update("UPDATE cliente SET nombre = ?, correo = ?, direccion = ?, correo_indice = ? WHERE id = ?",
                    cifrador.cifrar("nombre", claro(f, "nombre")), cifrador.cifrar("correo", correo),
                    cifrador.cifrar("direccion", claro(f, "direccion")), cifrador.indice(correo), f.get("id"));
        }
        jdbc.execute("CREATE UNIQUE INDEX IF NOT EXISTS cliente_correo_indice_uk ON cliente (correo_indice)");
        log.info("Clientes migrados al cifrado vigente: {}", filas.size());
    }

    private String claro(Map<String, Object> fila, String campo) {
        var valor = (String) fila.get(campo);
        return Cifrador.esCifrado(valor) ? cifrador.descifrar(campo, valor) : valor;
    }

    private void comprobar() {
        var hayIndice = jdbc.queryForObject("SELECT count(*) FROM information_schema.columns WHERE table_schema = current_schema() "
                + "AND table_name = 'cliente' AND column_name = 'correo_indice'", Integer.class) > 0;
        var filas = jdbc.queryForList("SELECT nombre, correo, direccion" + (hayIndice ? ", correo_indice" : "") + " FROM cliente");
        var pendientes = filas.stream().filter(f -> CAMPOS.stream().anyMatch(c -> f.get(c) != null && !cifrador.alDia((String) f.get(c)))
                || f.get("correo") != null && f.get("correo_indice") == null).count();
        if (!hayIndice || pendientes > 0) {
            throw new IllegalStateException("Faltan por migrar " + pendientes + " de " + filas.size()
                    + " clientes al cifrado vigente: respalda la base y arranca una vez con app.cifrado.migrar=true");
        }
    }

    private void sembrar() {
        if (clientes.count() > 0) return;
        var ana = nuevo("Ana Torres", "ana.torres@correo.example", "Av. Reforma 120, CDMX");
        nuevo("Luis Medina", "luis.medina@correo.example", "Calle Juárez 45, Puebla");

        // Pedido de ejemplo para que todas las tablas tengan un valor
        productos.findBySlug("polo-trimen").ifPresent(p -> {
            var pedido = new Pedido();
            pedido.cliente = ana;
            pedido.producto = p;
            pedido.color = p.colores.stream().filter(c -> c.nombre.equals("Azul")).findFirst().orElseThrow();
            pedido.talla = p.tallas.stream().filter(t -> t.nombre.equals("32")).findFirst().orElseThrow();
            pedido.cantidad = 1;
            pedido.precioUnitario = p.precioFinal();
            pedidos.save(pedido);
        });
    }

    private Cliente nuevo(String nombre, String correo, String direccion) {
        var c = new Cliente();
        c.nombre = nombre;
        c.correo = correo;
        c.correoIndice = cifrador.indice(correo);
        c.direccion = direccion;
        return clientes.save(c);
    }
}
