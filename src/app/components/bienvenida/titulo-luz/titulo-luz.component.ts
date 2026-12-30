import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, input } from '@angular/core';
import { LuzTitular } from '../fondo-hilos/fondo-hilos.component';
import { reducirMovimiento } from '../../../utils/movimiento';
import { ALTO, ARRIBA, LINEAS } from './titulo.datos';

const ESPERA_INICIAL = 900;
const BARRIDO = 1400;
const PAUSA = 1500;
/** La franja llega a 0,25 anchos de línea por detrás de su centro y a 0,2 por delante: con este margen entra y sale entera. */
const MARGEN = 0.27;

/**
 * Titular de la bienvenida: las letras van siempre rellenas y una franja de neón las enciende de izquierda a
 * derecha, primero una línea y después la otra, nunca las dos a la vez.
 */
@Component({
  selector: 'app-titulo-luz',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2>
      <span class="visualmente-oculto">Qué gusto verte por aquí.</span>
      @for (linea of lineas; track $index) {
        <span class="linea" aria-hidden="true" [style.width.em]="linea.ancho / 1000" [style.height.em]="alto / 1000">
          <svg class="letras" [attr.viewBox]="linea.caja">
            @for (letra of linea.letras; track $index) {
              <path [class.cielo]="letra.cielo" [attr.d]="letra.d" />
            }
          </svg>
          <svg class="neon" [attr.viewBox]="linea.caja">
            <linearGradient [attr.id]="'neon-' + $index" gradientUnits="userSpaceOnUse" [attr.x1]="linea.ancho * -0.25" [attr.x2]="linea.ancho * 0.2" y1="0" y2="0">
              <stop offset="0" stop-opacity="0" />
              <stop offset="0.17" stop-opacity="0.35" />
              <stop offset="0.4" />
              <stop class="nucleo" offset="0.556" />
              <stop offset="0.7" />
              <stop offset="0.84" stop-opacity="0.4" />
              <stop offset="1" stop-opacity="0" />
            </linearGradient>
            <path [attr.d]="linea.d" [attr.fill]="'url(#neon-' + $index + ')'" />
          </svg>
        </span>
      }
    </h2>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
      --color-neon: #00f0ff;
    }
    h2 {
      container-type: inline-size;
    }
    .linea {
      display: block;
      position: relative;
      /* cabe la línea más ancha y, en pantallas bajas, las dos sin barra */
      font-size: min(6.5rem, 12.5vh, calc(100cqi / var(--ancho)));
      line-height: 0;
    }
    svg {
      display: block;
      width: 100%;
      height: 100%;
      fill-rule: evenodd;
    }
    .letras {
      fill: var(--papel);
    }
    .cielo {
      fill: var(--cielo);
    }
    .neon {
      position: absolute;
      inset: 0;
      visibility: hidden;
      /* sigue la transparencia de la franja: el halo solo sale donde hay luz */
      filter: drop-shadow(0 0 min(6px, 0.05em) var(--color-neon)) drop-shadow(0 0 min(16px, 0.134em) var(--color-neon))
        drop-shadow(0 0 min(35px, 0.29em) var(--color-neon));
    }
    stop {
      stop-color: var(--color-neon);
    }
    .nucleo {
      stop-color: #f4ffff;
    }
  `,
  host: { '[style.--ancho]': 'ancho' },
})
export class TituloLuzComponent {
  protected readonly lineas = LINEAS.map((l) => ({ ...l, caja: `${l.x} ${ARRIBA} ${l.ancho} ${ALTO}`, d: l.letras.map((t) => t.d).join('') }));
  protected readonly alto = ALTO;
  protected readonly ancho = Math.max(...LINEAS.map((l) => l.ancho)) / 1000;

  /** Quieto mientras hay una ventana abierta encima. */
  readonly detenido = input(false);

  /** Dónde va la franja, para que el fondo la refleje. No es una señal: cambia en cada fotograma. */
  readonly luz: LuzTitular = { x: 0, y: 0, fuerza: 0 };

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    let espera = 0;
    let cuadro = 0;
    afterNextRender(() => {
      if (reducirMovimiento()) return;
      const neones = [...el.querySelectorAll<SVGSVGElement>('.neon')];
      const barrer = (i: number): void => {
        const { x, ancho } = LINEAS[i];
        const franja = neones[i].querySelector('linearGradient')!;
        const caja = neones[i].getBoundingClientRect();
        this.luz.y = caja.top + caja.height / 2;
        let inicio: number | undefined;
        let previo = 0;
        const paso = (ahora: number): void => {
          inicio ??= ahora;
          // Detenido, el inicio avanza con el reloj: al reanudar sigue donde iba
          if (this.detenido()) inicio += ahora - (previo || ahora);
          previo = ahora;
          const u = Math.min(1, (ahora - inicio) / BARRIDO);
          const suave = (1 - Math.cos(Math.PI * u)) / 2;
          const lugar = suave * (1 + 2 * MARGEN) - MARGEN;
          franja.setAttribute('gradientTransform', `translate(${x + ancho * lugar})`);
          this.luz.x = caja.left + caja.width * lugar;
          this.luz.fuerza = Math.sin(Math.PI * u) ** 2;
          neones[i].style.visibility = u < 1 ? 'visible' : '';
          if (u < 1) cuadro = requestAnimationFrame(paso);
          else if (i + 1 < neones.length) barrer(i + 1);
          else espera = window.setTimeout(barrer, PAUSA, 0);
        };
        cuadro = requestAnimationFrame(paso);
      };
      espera = window.setTimeout(barrer, ESPERA_INICIAL, 0);
    });
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(espera);
      cancelAnimationFrame(cuadro);
    });
  }
}
