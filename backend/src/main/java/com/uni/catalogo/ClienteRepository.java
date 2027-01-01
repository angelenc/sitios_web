package com.uni.catalogo;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.transaction.annotation.Transactional;

public interface ClienteRepository extends JpaRepository<Cliente, Long> {
    /** Por la huella del correo (Cifrador.indice): el correo cifrado cambia en cada escritura y no sirve para buscar. */
    Optional<Cliente> findByCorreoIndice(String indice);

    /** Sin los cancelados, que ya no tienen datos. */
    List<Cliente> findByCorreoIndiceNotNullOrderById();

    /** Cancelación: borra los datos de la persona y deja sus pedidos sin ella. */
    @Transactional
    @Modifying
    @Query("update Cliente c set c.nombre = null, c.correo = null, c.direccion = null, c.correoIndice = null "
            + "where c.id = :id and c.correoIndice is not null")
    int cancelar(Long id);
}
