import { DestroyRef, Directive, ElementRef, afterNextRender, inject } from '@angular/core';

/** Pone la clase `visto` la primera vez que el elemento entra en pantalla, y ya no la quita. */
@Directive({ selector: '[appAlVer]' })
export class AlVerDirective {
  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destruir = inject(DestroyRef);
    afterNextRender(() => {
      const observador = new IntersectionObserver(
        ([e]) => {
          if (!e.isIntersecting) return;
          el.classList.add('visto');
          observador.disconnect();
        },
        { rootMargin: '0px 0px -12% 0px' },
      );
      observador.observe(el);
      destruir.onDestroy(() => observador.disconnect());
    });
  }
}
