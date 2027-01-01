package com.uni.catalogo;

import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.Image;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.Rectangle;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/** Arma el PDF de una cotización o pedido: cliente, prenda, piezas por color, fecha y hora y la foto de la prenda. */
public final class CotizacionPdf {
    private static final Logger log = LoggerFactory.getLogger(CotizacionPdf.class);
    // shortcut: hora de la Ciudad de México fija; si el negocio abre en otra zona, guardar la zona del cliente
    private static final DateTimeFormatter FECHA =
            DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm:ss").withZone(ZoneId.of("America/Mexico_City"));
    private static final Color AZUL = new Color(0x0a, 0x5c, 0x7a); // --pavo de la marca
    private static final Font TITULO = new Font(Font.HELVETICA, 20, Font.BOLD, AZUL);
    private static final Font ETIQUETA = new Font(Font.HELVETICA, 10, Font.BOLD, Color.DARK_GRAY);
    private static final Font TEXTO = new Font(Font.HELVETICA, 11, Font.NORMAL, Color.BLACK);

    private CotizacionPdf() {}

    /**
     * @param lineas   las filas de la solicitud (una por color), la primera da el número y el cliente
     * @param fotoPath foto de la prenda en disco; si es nula o no se puede leer, el PDF sale sin ella
     */
    public static byte[] generar(List<Pedido> lineas, Path fotoPath) {
        var p = lineas.get(0);
        var esPedido = "pedido".equals(p.tipo);
        var salida = new ByteArrayOutputStream();
        var doc = new Document(PageSize.A4, 40, 40, 40, 40);
        PdfWriter.getInstance(doc, salida);
        doc.open();

        var titulo = new Paragraph("Uni + · " + (esPedido ? "Pedido #" : "Cotización #") + p.id, TITULO);
        titulo.setSpacingAfter(14);
        doc.add(titulo);

        var datos = new PdfPTable(new float[] {1, 2});
        datos.setWidthPercentage(100);
        fila(datos, "Fecha y hora de envío", FECHA.format(p.fecha));
        fila(datos, "Nombre completo", p.cliente.nombre);
        fila(datos, "Correo", p.cliente.correo);
        fila(datos, "Dirección de envío", p.cliente.direccion);
        fila(datos, "Prenda", p.producto.nombre);
        fila(datos, "Modelo", p.producto.modelo.nombre);
        fila(datos, "Material", p.producto.material.nombre);
        if (p.talla != null) fila(datos, "Talla", p.textoTalla());
        var colores = new StringBuilder();
        for (var l : lineas) {
            colores.append(colores.length() == 0 ? "" : "\n").append(l.color.nombre).append(": ").append(l.cantidad)
                    .append(l.cantidad == 1 ? " pieza" : " piezas");
        }
        fila(datos, "Piezas por color", colores.toString());
        fila(datos, "Total de piezas", String.valueOf(lineas.stream().mapToInt(l -> l.cantidad).sum()));
        if (p.precioUnitario != null) {
            var total = p.precioUnitario.multiply(java.math.BigDecimal.valueOf(lineas.stream().mapToInt(l -> l.cantidad).sum()));
            fila(datos, "Total estimado", "$" + total);
        }
        doc.add(datos);

        if (fotoPath != null) {
            try {
                var foto = Image.getInstance(Files.readAllBytes(fotoPath));
                foto.scaleToFit(300, 300);
                foto.setAlignment(Element.ALIGN_CENTER);
                foto.setSpacingBefore(18);
                doc.add(foto);
            } catch (Exception e) {
                log.warn("El PDF de la cotización {} sale sin foto ({}): {}", p.id, fotoPath, e.toString());
            }
        }
        doc.close();
        return salida.toByteArray();
    }

    private static void fila(PdfPTable t, String etiqueta, String valor) {
        var a = new PdfPCell(new Phrase(etiqueta, ETIQUETA));
        var b = new PdfPCell(new Phrase(valor == null ? "" : valor, TEXTO));
        for (var c : new PdfPCell[] {a, b}) {
            c.setBorder(Rectangle.BOTTOM);
            c.setBorderColor(Color.LIGHT_GRAY);
            c.setPadding(6);
        }
        t.addCell(a);
        t.addCell(b);
    }
}
