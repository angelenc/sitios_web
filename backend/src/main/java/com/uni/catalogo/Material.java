package com.uni.catalogo;

import jakarta.persistence.*;

@Entity
public class Material {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(unique = true, nullable = false) public String nombre;
}
