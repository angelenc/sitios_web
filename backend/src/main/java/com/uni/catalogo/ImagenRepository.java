package com.uni.catalogo;

import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ImagenRepository extends JpaRepository<Imagen, Long> {
    // Primero la marcada por defecto; si ninguna lo está, cualquiera del color.
    Optional<Imagen> findFirstByProductoSlugAndColorNombreOrderByPorDefectoDesc(String slug, String color);
    /** El recorte sin fondo (no es el por defecto). */
    Optional<Imagen> findFirstByProductoSlugAndColorNombreAndPorDefectoFalse(String slug, String color);
}
