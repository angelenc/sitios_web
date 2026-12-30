import { DestroyRef, Directive, ElementRef, inject } from '@angular/core';
import { reducirMovimiento } from '../utils/movimiento';

const DESPLAZAMIENTO = 30;

/**
 * Vitrina de una tarjeta: la luz de estudio (`.luz-foco`) sigue al ratón con retraso, y la clase `viva` deja correr
 * las animaciones solo mientras la tarjeta está a la vista.
 */
@Directive({ selector: '[appLuzEstudio]' })
export class LuzEstudioDirective {
  constructor() {
    const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    let marco = host.getBoundingClientRect();
    let x = 0;
    let y = 0;
    let destinoX = 0;
    let destinoY = 0;
    let cuadro = 0;
    let antes = 0;

    const avanzar = (ahora: number) => {
      // 0.08 por fotograma de 60 Hz; se corrige por el tiempo real para que a 120 Hz se vea igual
      const k = 1 - (1 - 0.08) ** (Math.max(0, ahora - antes) / 16.67);
      antes = ahora;
      x += (destinoX - x) * k;
      y += (destinoY - y) * k;
      const llego = Math.abs(destinoX - x) < 0.1 && Math.abs(destinoY - y) < 0.1;
      if (llego) [x, y] = [destinoX, destinoY];
      const foco = host.querySelector<HTMLElement>('.luz-foco');
      if (foco) foco.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      cuadro = llego ? 0 : requestAnimationFrame(avanzar);
    };
    const apuntar = (dx: number, dy: number) => {
      destinoX = dx;
      destinoY = dy;
      if (cuadro) return;
      antes = performance.now();
      cuadro = requestAnimationFrame(avanzar);
    };
    /** Posición del cursor en la tarjeta, de -1 a 1, llevada al desplazamiento máximo. */
    const desvio = (posicion: number) => Math.max(-1, Math.min(1, posicion * 2 - 1)) * DESPLAZAMIENTO;

    // Con addEventListener el movimiento del ratón no dispara la detección de cambios de Angular
    host.addEventListener('pointerenter', () => (marco = host.getBoundingClientRect()));
    host.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || reducirMovimiento()) return;
      apuntar(desvio((e.clientX - marco.left) / marco.width), desvio((e.clientY - marco.top) / marco.height));
    });
    host.addEventListener('pointerleave', (e) => {
      if (e.pointerType !== 'touch' && !reducirMovimiento()) apuntar(0, 0);
    });

    const observador = new IntersectionObserver((entradas) =>
      host.classList.toggle('viva', entradas[entradas.length - 1].isIntersecting),
    );
    observador.observe(host);
    inject(DestroyRef).onDestroy(() => {
      observador.disconnect();
      cancelAnimationFrame(cuadro);
    });
  }
}
