package com.uni.catalogo;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;

/** Una línea de la solicitud de un cliente: un producto en un color y una talla (una solicitud trae una línea por color). */
@Entity
public class Pedido {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @ManyToOne(optional = false) public Cliente cliente;
    @ManyToOne(optional = false) public Producto producto;
    @ManyToOne(optional = false) public Color color;
    /** La talla elegida; si se dieron número y letra, el número. Nula en las prendas sin talla (gorras). */
    @ManyToOne public Talla talla;
    /** La letra, solo cuando además se dio número. */
    @ManyToOne public Talla tamano;

    /**
     * Número de cotización: el id de la primera línea. Todas las líneas (una por color) de una misma solicitud lo
     * comparten. Nulo en los pedidos anteriores a este campo: su propio id es el número.
     */
    public Long cotizacion;

    /** «cotizacion» (consulta sin compromiso) o «pedido» (levantado desde la ficha o el carrito). Nulo = cotización. */
    @Column(length = 20) public String tipo;

    /** Piezas pedidas. Nulo en los pedidos anteriores a este campo. */
    public Integer cantidad;
    /** Precio por pieza al momento del pedido (con descuento); así un cambio de precio no altera pedidos viejos. */
    @Column(precision = 10, scale = 2) public BigDecimal precioUnitario;

    public Instant fecha = Instant.now();

    /** «32», «M» o «32 / M», el mismo texto que manda la página; vacío si la prenda no lleva talla. */
    public String textoTalla() {
        if (talla == null) return "";
        return tamano == null ? talla.nombre : talla.nombre + " / " + tamano.nombre;
    }
}
