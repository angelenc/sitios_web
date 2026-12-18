import { Directive, ElementRef, inject, input } from '@angular/core';
import { NO_CORREO, NO_NOMBRE } from '../utils/validadores';

/**
 * Quita lo que no se permite al teclear o pegar: en el nombre solo letras y espacios; en el correo letras, números,
 * . _ + - @ comillas y flechas. Así los números y símbolos del nombre ni siquiera aparecen.
 */
@Directive({
  selector: 'input[appFiltro]',
  host: { '(input)': 'filtrar()' },
})
export class FiltroEntradaDirective {
  readonly appFiltro = input.required<'nombre' | 'correo'>();
  private readonly el = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;

  filtrar(): void {
    const sucio = this.el.value;
    const limpio = sucio.replace(this.appFiltro() === 'nombre' ? NO_NOMBRE : NO_CORREO, '');
    if (limpio === sucio) return;
    const cursor = (this.el.selectionStart ?? limpio.length) - (sucio.length - limpio.length);
    this.el.value = limpio;
    this.el.setSelectionRange(Math.max(0, cursor), Math.max(0, cursor));
    // El formulario reactivo se entera del valor ya limpio
    this.el.dispatchEvent(new Event('input'));
  }
}
