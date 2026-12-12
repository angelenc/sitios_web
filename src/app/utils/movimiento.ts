/** Verdadero si el usuario pidió menos movimiento: las animaciones JS se muestran en su estado final. */
export function reducirMovimiento(): boolean {
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}
