package com.uni.catalogo;

import jakarta.persistence.*;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Set;

// Set (no List) porque dos colecciones EAGER en List hacen que Hibernate falle (MultipleBagFetchException).
@Entity
public class Producto {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(unique = true, nullable = false) public String slug;
    @Column(nullable = false) public String nombre;

    /** Precio de lista por pieza, en pesos. Nulo = "por cotizar". */
    @Column(precision = 10, scale = 2) public BigDecimal precio;
    /** Descuento sobre el precio de lista, en porcentaje (0 a 100). */
    @Min(0) @Max(100) public Integer descuento;

    @ManyToOne(optional = false) public Modelo modelo;
    @ManyToOne(optional = false) public Material material;

    @ManyToMany(fetch = FetchType.EAGER)
    @JoinTable(name = "producto_color",
            joinColumns = @JoinColumn(name = "producto_id"),
            inverseJoinColumns = @JoinColumn(name = "color_id"))
    public Set<Color> colores;

    @ManyToMany(fetch = FetchType.EAGER)
    @JoinTable(name = "producto_talla",
            joinColumns = @JoinColumn(name = "producto_id"),
            inverseJoinColumns = @JoinColumn(name = "talla_id"))
    public Set<Talla> tallas;

    /** Precio por pieza ya con el descuento; nulo si no hay precio. El servidor lo calcula siempre: no se confía en el del cliente. */
    public BigDecimal precioFinal() {
        if (precio == null) return null;
        int d = descuento == null ? 0 : descuento;
        return precio.multiply(BigDecimal.valueOf(100 - d)).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
    }
}
