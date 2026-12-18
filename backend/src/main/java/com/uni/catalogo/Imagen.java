package com.uni.catalogo;

import jakarta.persistence.*;

/** Foto de un producto en un color. La marcada porDefecto es la que se muestra al elegir ese color. */
@Entity
public class Imagen {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(unique = true, nullable = false) public String url;
    public boolean porDefecto;

    @ManyToOne(optional = false) public Producto producto;
    @ManyToOne(optional = false) public Color color;
}
