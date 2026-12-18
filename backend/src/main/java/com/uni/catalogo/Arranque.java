package com.uni.catalogo;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Al arrancar: cifra clientes antiguos que estén en texto plano y crea los datos de ejemplo si la base está vacía. */
@Component
public class Arranque implements CommandLineRunner {
    private static final Logger log = LoggerFactory.getLogger(Arranque.class);

    private final JdbcTemplate jdbc;
    private final Cifrador cifrador;
    private final ClienteRepository clientes;
    private final ProductoRepository productos;
    private final PedidoRepository pedidos;

    public Arranque(JdbcTemplate jdbc, Cifrador cifrador, ClienteRepository clientes,
                    ProductoRepository productos, PedidoRepository pedidos) {
        this.jdbc = jdbc;
        this.cifrador = cifrador;
        this.clientes = clientes;
        this.productos = productos;
        this.pedidos = pedidos;
    }

    @Override
    public void run(String... args) {
        cifrarFilasAntiguas();
        sembrar();
    }

    // JDBC directo: con JPA una fila leída en texto plano no cambia de valor y Hibernate no la reescribiría.
    private void cifrarFilasAntiguas() {
        var filas = jdbc.queryForList("SELECT id, nombre, correo, direccion FROM cliente");
        int cifradas = 0;
        for (var f : filas) {
            if (cifrador.esCifrado((String) f.get("correo"))) continue;
            jdbc.update("UPDATE cliente SET nombre = ?, correo = ?, direccion = ? WHERE id = ?",
                    cifrador.cifrar((String) f.get("nombre")),
                    cifrador.cifrar((String) f.get("correo")),
                    cifrador.cifrar((String) f.get("direccion")),
                    f.get("id"));
            cifradas++;
        }
        log.info("Clientes: {} cifrados ahora, {} en total", cifradas, filas.size());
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
        c.direccion = direccion;
        return clientes.save(c);
    }
}
