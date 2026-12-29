import { HttpErrorResponse } from '@angular/common/http';
import { environment } from '../../environments/environment';

/**
 * Correo de PRUEBA: mientras el servidor tenga `app.correo-prueba`, toda cotización o pedido se envía solo a esta dirección
 * (el cliente no recibe copia). Vacío = modo de prueba apagado: la página no muestra ninguna dirección.
 */
export const CORREO_PRUEBA: string = environment.correoPrueba;

export const API: string = environment.api;

/** Qué decirle al usuario cuando falla un envío al servidor. */
export function mensajeDeError(e: unknown): string {
  const estado = e instanceof HttpErrorResponse ? e.status : 0;
  if (estado === 0) return 'No hay conexión con el servidor. Inténtalo de nuevo en un momento.';
  if (estado === 429) return 'Hiciste demasiados intentos seguidos. Espera unos minutos e inténtalo de nuevo.';
  if (estado >= 400 && estado < 500) return 'El servidor no aceptó los datos. Revisa la talla, las piezas y tus datos.';
  return 'El servidor tuvo un problema. Inténtalo de nuevo.';
}
