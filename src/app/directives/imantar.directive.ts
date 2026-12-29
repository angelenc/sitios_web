import { Directive, ElementRef, inject } from '@angular/core';
import { reducirMovimiento } from '../utils/movimiento';

/**
 * Botón magnético: con el ratón encima, el elemento se desplaza levemente hacia el cursor.
 * Solo ratón y sin "reducir movimiento"; al salir vuelve a su sitio con un muelle suave.
 */
@Directive({
  selector: '[appImantar]',
  host: {
    '(pointermove)': 'mover($event)',
    '(pointerleave)': 'soltar()',
  },
})
export class ImantarDirective {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  mover(evento: PointerEvent): void {
    if (evento.pointerType !== 'mouse' || reducirMovimiento()) return;
    const r = this.el.getBoundingClientRect();
    const x = (evento.clientX - r.left - r.width / 2) * 0.22;
    const y = (evento.clientY - r.top - r.height / 2) * 0.22;
    this.el.style.transition = 'transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)';
    this.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  soltar(): void {
    this.el.style.transition = 'transform 0.3s cubic-bezier(0.22, 1, 0.36, 1)';
    this.el.style.transform = '';
  }
}
