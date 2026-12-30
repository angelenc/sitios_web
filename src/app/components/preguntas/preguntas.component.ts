import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { reducirMovimiento } from '../../utils/movimiento';

/** Preguntas frecuentes del catálogo (ancla #preguntas). */
@Component({
  selector: 'app-preguntas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './preguntas.component.html',
  styleUrl: './preguntas.component.scss',
})
export class PreguntasComponent {
  protected readonly preguntas = [
    { p: '¿El bordado tiene costo extra?', r: 'No. Cada playera incluye un bordado.' },
    { p: '¿Qué tallas manejan?', r: 'En hombre de la 28 a la 48; en mujer de XCH a XXXG. Todas las tallas en todos los modelos.' },
    {
      p: '¿Puedo ver la prenda en otro color?',
      r: 'Sí. En cada modelo eliges entre los colores disponibles y la vista previa tiñe la prenda real; los logos se ajustan para que se lean bien sobre el color nuevo.',
    },
    { p: '¿De qué está hecha la tela?', r: '50% poliéster y 50% algodón, en piqué o en dry fit según el modelo.' },
    { p: '¿Cómo recibo mi cotización?', r: 'Al enviar el formulario de la prenda te llega una copia por correo y el equipo de servicio la revisa.' },
  ];

  /** Vacío sin JS o con movimiento reducido: todo se ve quieto. */
  protected readonly entrada = signal<'' | 'esperando' | 'visible'>('');
  private readonly lista = viewChild.required<ElementRef<HTMLElement>>('lista');

  constructor() {
    const destruir = inject(DestroyRef);
    afterNextRender(() => {
      if (reducirMovimiento()) return;
      this.entrada.set('esperando');
      const observador = new IntersectionObserver(
        ([e]) => {
          if (!e.isIntersecting) return;
          this.entrada.set('visible');
          observador.disconnect();
        },
        { threshold: 0.2 },
      );
      observador.observe(this.lista().nativeElement);
      destruir.onDestroy(() => observador.disconnect());
    });
  }
}
