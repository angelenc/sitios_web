package com.uni.catalogo;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.stereotype.Service;

/** Envía el correo de una cotización o pedido con el PDF adjunto. Un fallo no anula el pedido ya guardado: devuelve si salió. */
@Service
@EnableAsync // aquí, junto al único método @Async
public class CotizacionCorreoService {
    private static final Logger log = LoggerFactory.getLogger(CotizacionCorreoService.class);

    private final ObjectProvider<JavaMailSender> correo; // vacío si no hay SMTP configurado
    private final ImagenRepository imagenes;
    private final String correoServicio;
    private final String correoPrueba;
    private final String nombreAdmin;
    private final Path carpetaImagenes;

    public CotizacionCorreoService(ObjectProvider<JavaMailSender> correo, ImagenRepository imagenes,
                                   @Value("${app.correo-servicio}") String correoServicio,
                                   @Value("${app.correo-prueba:}") String correoPrueba,
                                   @Value("${app.admin-nombre:Equipo de servicio}") String nombreAdmin,
                                   // Las fotos viven en el frontend (public/); en producción apuntar a donde se publiquen.
                                   @Value("${app.imagenes-dir:../public}") String carpetaImagenes) {
        this.correo = correo;
        this.imagenes = imagenes;
        this.correoServicio = correoServicio;
        this.correoPrueba = correoPrueba;
        this.nombreAdmin = nombreAdmin;
        this.carpetaImagenes = Path.of(carpetaImagenes).toAbsolutePath().normalize();
    }

    public boolean enviar(List<Pedido> lineas) {
        var p = lineas.get(0);
        var sender = correo.getIfAvailable();
        if (sender == null) {
            log.warn("Cotización {} guardada, pero no hay SMTP configurado: no se envió correo", p.id);
            return false;
        }
        if (correoPrueba.isBlank() && correoServicio.isBlank()) {
            log.warn("Cotización {} guardada, pero falta app.correo-servicio: no se envió correo", p.id);
            return false;
        }
        try {
            var esPedido = "pedido".equals(p.tipo);
            var solicitud = esPedido ? "pedido" : "cotización";
            var pdf = CotizacionPdf.generar(lineas, foto(p));

            var msg = sender.createMimeMessage();
            var h = new MimeMessageHelper(msg, true, "UTF-8");
            // El correo es para el administrador (equipo de servicio); en modo de prueba llega al correo de prueba.
            // Reply-To al cliente: al responder se escribe directo a quien pidió.
            h.setTo(correoPrueba.isBlank() ? correoServicio : correoPrueba);
            h.setReplyTo(p.cliente.correo);
            h.setSubject("Solicitud de " + solicitud);
            h.setText("Hola, " + nombreAdmin + ":\n\n"
                    + "Recibimos una solicitud de " + solicitud + " de " + p.cliente.nombre + ". Adjuntamos el detalle del pedido en el PDF\n\n"
                    + "Datos del cliente:\n"
                    + "Nombre: " + p.cliente.nombre + "\n"
                    + "Dirección de envío: " + p.cliente.direccion + "\n\n"
                    + "Favor de revisar la solicitud y ponerse en contacto con el cliente para gestionar la " + solicitud + " y la entrega.\n\n"
                    + "Saludos,\n"
                    + p.cliente.nombre);
            h.addAttachment((esPedido ? "Pedido-" : "Cotizacion-") + p.id + ".pdf", new ByteArrayResource(pdf), "application/pdf");
            sender.send(msg);
            return true;
        } catch (Exception e) { // MailException, MessagingException o un error al armar el PDF
            log.error("No se pudo enviar el correo de la cotización {}: {}", p.id, e.getClass().getSimpleName()); // sin el mensaje: puede traer la dirección
            return false;
        }
    }

    /** Código de acceso al panel Clientes. En modo de prueba llega al correo de prueba (diciendo para quién era).
     *  Va en segundo plano: así la respuesta tarda lo mismo exista o no el cliente. */
    @Async
    public void enviarCodigo(String correoCliente, String codigo) {
        var sender = correo.getIfAvailable();
        if (sender == null) {
            log.warn("No hay SMTP configurado: no se envió el código de acceso");
            return;
        }
        try {
            var m = new org.springframework.mail.SimpleMailMessage();
            m.setTo(correoPrueba.isBlank() ? correoCliente : correoPrueba);
            m.setSubject("Tu código de acceso a Uni +");
            m.setText((correoPrueba.isBlank() ? "" : "[CORREO DE PRUEBA] Era para: " + correoCliente + "\n\n")
                    + "Tu código es " + codigo + ". Vale 10 minutos y sirve una sola vez.\n"
                    + "Si no lo pediste, ignora este mensaje.");
            sender.send(m);
        } catch (Exception e) {
            log.error("No se pudo enviar el código de acceso: {}", e.getClass().getSimpleName());
        }
    }

    /** Recorte sin fondo de la prenda (el .png junto al .webp del recorte; el PDF no lee webp); nulo si no hay o no está en disco. */
    private Path foto(Pedido p) {
        return imagenes.findFirstByProductoSlugAndColorNombreAndPorDefectoFalse(p.producto.slug, "Original")
                .map(i -> carpetaImagenes.resolve(i.url.replaceFirst("^/", "").replaceFirst("\\.webp$", ".png")).normalize())
                .filter(f -> f.startsWith(carpetaImagenes) && Files.isReadable(f))
                .orElse(null);
    }
}
