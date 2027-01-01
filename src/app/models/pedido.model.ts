/**
 * Modelo de los clientes y de lo que piden: datos del cliente, cotizaciones y pedidos (con sus líneas por color),
 * lo que devuelve y recibe la API y las prendas del carrito.
 */

export interface DatosCliente {
  nombre: string;
  correo: string;
  direccion: string;
}

export interface Cliente extends DatosCliente {
  id: number;
}

/** Piezas de un color dentro de una cotización ("10 naranjas"). */
export interface LineaCotizacion {
  color: string;
  cantidad: number;
}

/** «cotizacion» = consulta sin compromiso; «pedido» = pedido en firme. Los dos salen del carrito. */
export type TipoSolicitud = 'cotizacion' | 'pedido';

export interface Cotizacion {
  id: string;
  tipo: TipoSolicitud;
  producto: string;
  talla: string;
  /** Piezas por color; la suma es `cantidad`. */
  lineas: LineaCotizacion[];
  /** Piezas de toda la cotización. */
  cantidad: number;
  /** Total estimado en pesos; nulo si el producto no tiene precio. */
  total: number | null;
  cliente: DatosCliente;
  /** Correo al que se envía la cotización o el pedido. */
  enviadoA: string;
  /** Falso si quedó guardada pero el servidor no pudo enviar el correo. */
  correoEnviado: boolean;
  fecha: Date;
}

/** Pedido guardado, tal como lo ve el equipo (solo los campos que se usan). */
export interface PedidoApi {
  id: number;
  /** Número de cotización compartido por las líneas de una misma solicitud; nulo en los pedidos antiguos. */
  cotizacion: number | null;
  tipo: TipoSolicitud | null;
  producto: { nombre: string };
  color: { nombre: string };
  talla: { nombre: string } | null; // nula en las gorras
  /** La letra, cuando además se eligió número. */
  tamano?: { nombre: string } | null;
  cantidad: number | null;
  precioUnitario: number | null;
  cliente: Cliente;
  fecha: string;
}

/** Lo que la API pública devuelve al enviar un pedido: no incluye datos del cliente. */
export interface RespuestaPedido {
  id: number;
  tipo: TipoSolicitud;
  producto: string;
  talla: string;
  cantidad: number;
  total: number | null;
  fecha: string;
  lineas: LineaCotizacion[];
  correoEnviado?: boolean;
}

/** Una prenda en el carrito: su talla y las piezas por color que se eligieron en la ficha. */
export interface ItemCarrito {
  id: string;
  slug: string;
  nombre: string;
  /** «32», «M» o «32 / M» (utils/tallas.ts). Vacía mientras no se elige: se puede elegir en la ficha o ya en el carrito. */
  talla: string;
  lineas: LineaCotizacion[];
  /** Piezas de la prenda (la suma de `lineas`). */
  cantidad: number;
  /** Imagen para la lista: el recorte si existe y, si no, la foto del catálogo. */
  imagen: string;
  /** Precio por pieza al agregar (solo para mostrar: el servidor vuelve a calcularlo). Nulo si está por cotizar. */
  precioUnitario: number | null;
}
