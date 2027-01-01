package com.uni.catalogo;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

// Campos públicos a propósito: Hibernate y Jackson los leen directo, sin getters/setters.
// Nombre, correo y dirección se guardan cifrados (ver Cifrador): el texto cifrado en base64 ocupa ~1,4 veces los bytes del
// original, así que la dirección (500 caracteres, hasta 2 bytes cada uno) necesita length 2000.
@Entity
public class Cliente {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;

    /** Solo letras (mayúsculas, minúsculas y acentos) y espacios entre palabras: sin números, símbolos ni flechas. */
    @NotBlank @Size(min = 3, max = 200)
    @Pattern(regexp = "^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+( [A-Za-zÁÉÍÓÚÜÑáéíóúüñ]+)*$", message = "Solo letras y acentos")
    @Convert(converter = CifradoConverter.Nombre.class) @Column(length = 1000)
    public String nombre;

    /** El formulario acepta «"Nombre" <correo@dominio.com>» y guarda solo la dirección: aquí llega sin comillas ni flechas. */
    @NotBlank @Email @Size(max = 100)
    @Convert(converter = CifradoConverter.Correo.class) @Column(length = 1000)
    public String correo;

    /** Huella del correo (Cifrador.indice): con ella se busca y se evita repetirlo. Nula si el cliente canceló sus datos. */
    @JsonIgnore
    @Column(unique = true, length = 64)
    public String correoIndice;

    @NotBlank @Size(min = 8, max = 500)
    @Convert(converter = CifradoConverter.Direccion.class) @Column(length = 2000)
    public String direccion;
}
