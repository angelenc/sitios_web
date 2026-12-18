package com.uni.catalogo;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import org.springframework.stereotype.Component;

/** Cifra al escribir en la base y descifra al leer; el resto del código ve siempre texto normal. */
@Converter
@Component
public class CifradoConverter implements AttributeConverter<String, String> {
    private final Cifrador cifrador;

    public CifradoConverter(Cifrador cifrador) {
        this.cifrador = cifrador;
    }

    @Override
    public String convertToDatabaseColumn(String atributo) {
        return cifrador.cifrar(atributo);
    }

    @Override
    public String convertToEntityAttribute(String columna) {
        return cifrador.descifrar(columna);
    }
}
