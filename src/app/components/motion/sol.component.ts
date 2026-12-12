import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, viewChild } from '@angular/core';
import { reducirMovimiento } from '../../utils/movimiento';

interface Rayo {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** Rayos radiales de igual largo alrededor del centro. */
function rayos(cantidad: number, radioInicial: number, radioFinal: number): Rayo[] {
  return Array.from({ length: cantidad }, (_, i) => {
    const angulo = (i * 2 * Math.PI) / cantidad;
    return {
      x1: +(Math.cos(angulo) * radioInicial).toFixed(2),
      y1: +(Math.sin(angulo) * radioInicial).toFixed(2),
      x2: +(Math.cos(angulo) * radioFinal).toFixed(2),
      y2: +(Math.sin(angulo) * radioFinal).toFixed(2),
    };
  });
}

/**
 * Sol de rayos: un único anillo de rayos centrado que gira lentamente sobre su propio centro.
 * Ocupa el cuadro que lo contiene; el cuadro recorta los rayos en sus bordes.
 */
@Component({
  selector: 'app-sol',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg viewBox="-100 -100 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <g class="rayos" #rayos>
        @for (r of lineas; track $index) {
          <line [attr.x1]="r.x1" [attr.y1]="r.y1" [attr.x2]="r.x2" [attr.y2]="r.y2" />
        }
      </g>
    </svg>
  `,
  styles: `
    :host {
      display: block;
      pointer-events: none;
    }
    svg {
      display: block;
      width: 100%;
      height: 100%;
      overflow: visible;
    }
    line {
      stroke: var(--acento);
      stroke-width: 1;
      stroke-linecap: round;
      opacity: 0.35;
    }
  `,
})
export class SolComponent {
  private readonly grupo = viewChild.required<ElementRef<SVGGElement>>('rayos');

  /* Desde el centro (0) para que no quede un disco vacío; exterior mayor que la vista para llegar a las esquinas */
  protected readonly lineas = rayos(48, 0, 170);

  constructor() {
    const destruir = inject(DestroyRef);
    afterNextRender(() => {
      if (reducirMovimiento()) return;
      const el = this.grupo().nativeElement;
      const inicio = performance.now();
      let frame = 0;
      /* Giro explícito alrededor de (0, 0): el centro del cuadro, donde está la camisa */
      const paso = (ahora: number) => {
        const grados = (((ahora - inicio) / VUELTA_MS) * 360) % 360;
        el.setAttribute('transform', `rotate(${grados.toFixed(3)} 0 0)`);
        frame = requestAnimationFrame(paso);
      };
      frame = requestAnimationFrame(paso);
      destruir.onDestroy(() => cancelAnimationFrame(frame));
    });
  }
}

const VUELTA_MS = 120000;
