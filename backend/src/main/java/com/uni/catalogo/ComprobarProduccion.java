package com.uni.catalogo;

import java.util.ArrayList;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/** Al publicar (perfil prod), el servidor no arranca con una configuración insegura. Dice qué falta, nunca el valor. */
@Component
@Profile("prod")
public class ComprobarProduccion {
    public ComprobarProduccion(@Value("${spring.datasource.url}") String base, @Value("${app.admin.clave}") String clave,
                               @Value("${app.cors.origenes}") String origenes, @Value("${app.correo-prueba}") String correoPrueba,
                               @Value("${app.correo-servicio}") String correoServicio, @Value("${app.ejemplos}") boolean ejemplos) {
        var faltas = new ArrayList<String>();
        if (!base.contains("sslmode=verify-full")) faltas.add("DB_URL sin sslmode=verify-full");
        if (clave.length() < 16) faltas.add("ADMIN_CLAVE de menos de 16 caracteres");
        for (var o : origenes.split(",")) {
            if (!o.strip().startsWith("https://") || o.contains("*")) faltas.add("CORS_ORIGENES: solo dominios https exactos");
        }
        if (!correoPrueba.isBlank()) faltas.add("CORREO_PRUEBA debe estar vacía");
        if (correoServicio.isBlank()) faltas.add("falta CORREO_SERVICIO");
        if (ejemplos) faltas.add("EJEMPLOS debe ser false");
        if (!faltas.isEmpty()) throw new IllegalStateException("Configuración insegura para publicar: " + String.join("; ", faltas));
    }
}
