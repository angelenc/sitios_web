package com.uni.catalogo;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import org.springframework.stereotype.Component;

/** Cifra al escribir en la base y descifra al leer; el resto del código ve siempre texto normal. Uno por campo: el nombre va en el sello. */
abstract class CifradoConverter implements AttributeConverter<String, String> {
    private final Cifrador cifrador;
    private final String campo;

    CifradoConverter(Cifrador cifrador, String campo) {
        this.cifrador = cifrador;
        this.campo = campo;
    }

    @Override
    public String convertToDatabaseColumn(String atributo) {
        return cifrador.cifrar(campo, atributo);
    }

    @Override
    public String convertToEntityAttribute(String columna) {
        return cifrador.descifrar(campo, columna);
    }

    @Converter @Component
    static class Nombre extends CifradoConverter {
        Nombre(Cifrador c) { super(c, "nombre"); }
    }

    @Converter @Component
    static class Correo extends CifradoConverter {
        Correo(Cifrador c) { super(c, "correo"); }
    }

    @Converter @Component
    static class Direccion extends CifradoConverter {
        Direccion(Cifrador c) { super(c, "direccion"); }
    }
}
