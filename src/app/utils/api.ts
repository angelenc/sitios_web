import { HttpErrorResponse } from '@angular/common/http';

/**
 * Correo de PRUEBA: mientras el servidor tenga `app.correo-prueba`, toda cotización o pedido se envía solo a esta dirección
 * (el cliente no recibe copia). Debe ser el mismo valor que en `backend/src/main/resources/application.properties`.
 */
export const CORREO_PRUEBA = 'jonathansilvafajardo@gmail.com';

// shortcut: URL fija de desarrollo; moverla a environment cuando haya un servidor publicado.
export const API = 'http://localhost:8080/api';

/** Qué decirle al usuario cuando falla un envío al servidor. */
export function mensajeDeError(e: unknown): string {
  const estado = e instanceof HttpErrorResponse ? e.status : 0;
  if (estado === 0) return 'No hay conexión con el servidor. Revisa que esté encendido (puerto 8080).';
  if (estado >= 400 && estado < 500) return 'El servidor no aceptó los datos. Revisa la talla, las piezas y tus datos.';
  return 'El servidor tuvo un problema. Inténtalo de nuevo.';
}
