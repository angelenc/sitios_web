package com.uni.catalogo;

import jakarta.persistence.*;

@Entity
public class Color {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    @Column(unique = true, nullable = false) public String nombre;
    @Column(nullable = false) public String hex;
}
