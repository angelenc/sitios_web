import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, input } from '@angular/core';
import { reducirMovimiento } from '../../../utils/movimiento';

const ESPERA_INICIAL = 3500;
const GIRO = 2000;
const DESCANSO = 5000;

type Punto = readonly [number, number];
/**
 * Un cuarto de la figura, de la punta de arriba a la de la derecha: punta, control, valle, control y punta diagonal
 * (la otra mitad es su espejo). Unidades: px del logo a 67,2 px. Las dos figuras tienen los mismos puntos, así una se
 * abre en la otra.
 */
const MAS: readonly Punto[] = [[0.15, -12.5], [0.15, -9], [0.15, -6], [0.15, -3], [0.15, -0.15]];
const ESTRELLA: readonly Punto[] = [[0, -17], [0.5, -5.6], [1.5, -3.5], [3, -4], [6.6, -6.6]];
/** Inclinación del «+» de la cursiva: al volverse estrella se endereza. */
const INCLINACION = 0.256;
const COPIAS = [3, 2, 1, 0];

const mezclar = (a: number, b: number, m: number) => a + (b - a) * m;
const suave = (u: number) => u * u * u * (u * (6 * u - 15) + 10);

/** Contorno de la figura: `m` 0 = más, 1 = estrella; `giro` en vueltas. */
function figura(m: number, giro: number): string {
  const p = MAS.map(([x, y], i): Punto => [mezclar(x, ESTRELLA[i][0], m), mezclar(y, ESTRELLA[i][1], m)]);
  const inclinacion = INCLINACION * (1 - m);
  // Crece un poco a mitad del cambio, como si tomara impulso
  const escala = 1 + 0.16 * Math.sin(Math.PI * m);
  let d = '';
  for (let cuarto = 0; cuarto < 4; cuarto++) {
    const a = 2 * Math.PI * giro + (cuarto * Math.PI) / 2;
    const [cos, sen] = [Math.cos(a) * escala, Math.sin(a) * escala];
    const en = ([x, y]: Punto) => {
      const [rx, ry] = [x * cos - y * sen, x * sen + y * cos];
      return `${(rx - ry * inclinacion).toFixed(2)} ${ry.toFixed(2)}`;
    };
    const espejo = ([x, y]: Punto): Punto => [-y, -x];
    d += `${cuarto ? 'L' : 'M'}${en(p[0])}Q${en(p[1])} ${en(p[2])}Q${en(p[3])} ${en(p[4])}`;
    d += `Q${en(espejo(p[3]))} ${en(espejo(p[2]))}Q${en(espejo(p[1]))} ${en(espejo(p[0]))}`;
  }
  return d + 'Z';
}

/**
 * El «+» del logo: a los 3,5 s gira 2 s y se abre en una estrella; 5 s después gira de nuevo y vuelve a ser «+», y así
 * sucesivamente. El carácter real sigue debajo, transparente: conserva el sitio y lo leen los lectores de pantalla.
 */
@Component({
  selector: 'app-signo-estrella',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `+<span class="halo" aria-hidden="true"></span
    ><svg viewBox="-32 -32 64 64" aria-hidden="true">
      @for (c of copias; track c) {
        <path [attr.d]="inicial" [attr.opacity]="c ? 0 : 1" />
      }
      <g class="chispas">
        @for (a of [45, 135, 225, 315]; track a) {
          <circle r="0.9" cy="-10" [attr.transform]="'rotate(' + a + ')'" />
        }
      </g>
    </svg>`,
  styles: `
    :host {
      --m: 0;
      position: relative;
      color: transparent;
    }
    /* centrado sobre el «+» de Fraunces cursiva */
    svg,
    .halo {
      position: absolute;
      left: 0.2865em;
      top: 0.639em;
      width: 0.9524em;
      height: 0.9524em;
      margin: -0.4762em 0 0 -0.4762em;
      pointer-events: none;
    }
    svg {
      overflow: visible;
    }
    path {
      fill: color-mix(in srgb, #f3fdff calc(var(--m) * 100%), var(--cielo));
      stroke: color-mix(in srgb, #f3fdff calc(var(--m) * 100%), var(--cielo));
      stroke-width: calc(1.7px - 1.1px * var(--m));
      stroke-linejoin: round;
    }
    .chispas {
      fill: #f3fdff;
      opacity: 0;
    }
    .halo {
      border-radius: 50%;
      background: radial-gradient(closest-side, rgb(0 240 255 / 0.55), rgb(0 240 255 / 0.16) 45%, transparent);
      opacity: calc(var(--m) * 0.85);
    }
  `,
})
export class SignoEstrellaComponent {
  /** Quieto mientras hay una ventana abierta encima. */
  readonly detenido = input(false);
  protected readonly copias = COPIAS;
  protected readonly inicial = figura(0, 0);

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    let espera = 0;
    let cuadro = 0;
    afterNextRender(() => {
      if (reducirMovimiento()) return;
      const trazos = [...el.querySelectorAll('path')];
      const chispas = el.querySelector<SVGGElement>('.chispas')!;
      const girar = (aEstrella: boolean): void => {
        let inicio: number | undefined;
        let previo = 0;
        const paso = (ahora: number): void => {
          inicio ??= ahora;
          if (this.detenido()) inicio += ahora - (previo || ahora);
          previo = ahora;
          const u = Math.min(1, (ahora - inicio) / GIRO);
          const forma = (v: number) => {
            // La figura cambia en la parte rápida del giro
            const m = suave(Math.min(1, Math.max(0, (v - 0.22) / 0.56)));
            return aEstrella ? m : 1 - m;
          };
          const impulso = Math.sin(Math.PI * u);
          trazos.forEach((t, i) => {
            // Las copias van unas centésimas por detrás: dejan la estela del giro
            const v = Math.max(0, u - COPIAS[i] * 0.022);
            t.setAttribute('d', figura(forma(v), suave(v)));
            if (COPIAS[i]) t.setAttribute('opacity', (impulso * (0.42 - COPIAS[i] * 0.1)).toFixed(3));
          });
          el.style.setProperty('--m', forma(u).toFixed(3));
          // Cuatro chispas salen despedidas a mitad del giro
          const c = Math.min(1, Math.max(0, (u - 0.42) / 0.5));
          chispas.style.opacity = String(Math.sin(Math.PI * c) * 0.9);
          chispas.style.transform = `rotate(${60 * c}deg) scale(${0.9 + 1.3 * c * (2 - c)})`;
          if (u < 1) cuadro = requestAnimationFrame(paso);
          else espera = window.setTimeout(girar, DESCANSO, !aEstrella);
        };
        cuadro = requestAnimationFrame(paso);
      };
      espera = window.setTimeout(girar, ESPERA_INICIAL, true);
    });
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(espera);
      cancelAnimationFrame(cuadro);
    });
  }
}
