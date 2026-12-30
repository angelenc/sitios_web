import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, effect, inject, input, viewChild } from '@angular/core';
import { reducirMovimiento } from '../../../utils/movimiento';
import { corriente } from './corriente';

/** Todo lo que se puede ajustar del fondo. */
const AJUSTES = {
  /** Líneas ordenadas de arriba abajo: las tres primarias y, el resto, secundarias. */
  lineas: 17,
  /** Lugar de las primarias (fracción de las líneas). */
  primarias: [0.14, 0.5, 0.82],
  /** Desfase de la ola entre una línea y la siguiente (rad). */
  fase: 0.22,
  /** Amplitud de la ola en px: crece con el ancho entre estos límites. */
  amplitud: [8, 22] as const,
  /** Multiplicador global: 0.5 va a la mitad, 2 al doble. */
  velocidad: 1,
  primaria: { color: '#7fe3e0', opacidad: [0.36, 0.4], grosor: [1.2, 1.5] },
  secundaria: { color: '#6fcfd8', opacidad: [0.19, 0.25], grosor: [0.7, 1] },
  /** Dos por primaria: se desprenden de ella y vuelven a unirse. */
  filamento: { color: '#66c3cf', opacidad: [0.14, 0.16], grosor: [0.5, 0.5] },
  /** Tinte del neón del titular: color, opacidad máxima que suma y alcance en px. */
  neon: { color: '0 240 255', opacidad: 0.12, alcance: 300 },
};
const PASO = 10;
/** Instante de la pose fija con «reducir movimiento». */
const POSE = 9;

/** Luz del titular en coordenadas de la ventana; `fuerza` va de 0 a 1. La escribe el titular en cada fotograma. */
export interface LuzTitular {
  x: number;
  y: number;
  fuerza: number;
}

/**
 * Fondo de la bienvenida: una corriente de líneas que nunca se cruzan, en tres niveles de presencia.
 * Un solo canvas; la app no usa zone.js, así que no dispara detección de cambios.
 */
@Component({
  selector: 'app-fondo-hilos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<canvas #lienzo aria-hidden="true"></canvas>`,
  styles: `
    :host {
      position: absolute;
      inset: 0;
      pointer-events: none;
      transition: opacity 0.3s;
      /* Fundido lateral, viñeta en las esquinas y calma detrás del texto, el logo, el menú, el nombre de la prenda y la franja de datos */
      mask-image:
        linear-gradient(90deg, transparent, #000 14% 86%, transparent),
        radial-gradient(ellipse farthest-corner, #000 72%, rgb(0 0 0 / 0.4)),
        radial-gradient(ellipse 40% 46% at 22% 48%, rgb(0 0 0 / 0.45) 50%, #000 100%),
        radial-gradient(ellipse 15% 13% at 8% 10%, rgb(0 0 0 / 0.25) 55%, #000 100%),
        radial-gradient(ellipse 17% 9% at 50% 10%, rgb(0 0 0 / 0.3) 60%, #000 100%),
        radial-gradient(ellipse 17% 9% at 78% 75%, rgb(0 0 0 / 0.25) 60%, #000 100%),
        linear-gradient(#000 calc(var(--franja, 86%) - 4px), rgb(0 0 0 / 0.5) calc(var(--franja, 86%) + 24px));
      mask-composite: intersect;
    }
    canvas {
      display: block;
      width: 100%;
      height: 100%;
    }
    @media (max-width: 899px) {
      :host {
        opacity: 0.6;
        mask-image: linear-gradient(90deg, transparent, #000 14% 86%, transparent);
      }
    }
  `,
})
export class FondoHilosComponent {
  readonly luz = input.required<LuzTitular>();
  /** Franja de datos: las líneas se juntan a su altura y se calman detrás de sus textos. */
  readonly franja = input.required<HTMLElement>();
  readonly detenido = input(false);

  private readonly lienzo = viewChild.required<ElementRef<HTMLCanvasElement>>('lienzo');
  private readonly quieto = reducirMovimiento();
  private readonly primarias = AJUSTES.primarias.map((p) => Math.round(p * (AJUSTES.lineas - 1)));
  private ctx: CanvasRenderingContext2D | null = null;
  private ancho = 0;
  private alto = 0;
  private foco = 0;
  private cuadro = 0;

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const limpiar: (() => void)[] = [];
    afterNextRender(() => {
      const lienzo = this.lienzo().nativeElement;
      const franja = this.franja();
      this.ctx = lienzo.getContext('2d');
      const tamano = new ResizeObserver(() => {
        const dpr = Math.min(devicePixelRatio, 2);
        this.ancho = lienzo.clientWidth;
        this.alto = lienzo.clientHeight;
        lienzo.width = Math.round(this.ancho * dpr);
        lienzo.height = Math.round(this.alto * dpr);
        this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
        // En el celular la franja queda más abajo de la pantalla: ahí se usa una altura fija
        this.foco = Math.min(franja.offsetTop, this.alto * 0.86);
        host.style.setProperty('--franja', `${this.foco}px`);
        this.dibujar(performance.now());
      });
      tamano.observe(lienzo);
      tamano.observe(franja);
      const visibilidad = () => this.andar(!document.hidden && !this.detenido());
      document.addEventListener('visibilitychange', visibilidad);
      limpiar.push(
        () => tamano.disconnect(),
        () => document.removeEventListener('visibilitychange', visibilidad),
      );
      visibilidad();
    });
    effect(() => {
      const detenido = this.detenido();
      if (this.ctx) this.andar(!detenido && !document.hidden);
    });
    inject(DestroyRef).onDestroy(() => {
      this.andar(false);
      limpiar.forEach((f) => f());
    });
  }

  private andar(si: boolean): void {
    cancelAnimationFrame(this.cuadro);
    if (!si || this.quieto) return;
    const paso = (ahora: number) => {
      this.dibujar(ahora);
      this.cuadro = requestAnimationFrame(paso);
    };
    this.cuadro = requestAnimationFrame(paso);
  }

  private dibujar(ahora: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const { ancho, alto, primarias } = this;
    const { lineas, filamentos } = corriente({
      ancho,
      alto,
      foco: this.foco,
      paso: PASO,
      lineas: AJUSTES.lineas,
      primarias,
      fase: AJUSTES.fase,
      amplitud: Math.min(AJUSTES.amplitud[1], Math.max(AJUSTES.amplitud[0], ancho * 0.018)),
      // Tiempo real en segundos: la velocidad no depende de los fotogramas
      t: this.quieto ? POSE : (ahora / 1000) * AJUSTES.velocidad,
    });

    const luz = this.luz();
    let brillo: CanvasGradient | null = null;
    if (luz.fuerza > 0) {
      const { color, alcance } = AJUSTES.neon;
      brillo = ctx.createLinearGradient(luz.x - alcance, 0, luz.x + alcance, 0);
      for (const [p, a] of [[0, 0], [0.25, 0.25], [0.5, 1], [0.75, 0.25], [1, 0]]) brillo.addColorStop(p, `rgb(${color} / ${a})`);
    }

    ctx.clearRect(0, 0, ancho, alto);
    const trazar = (ys: Float32Array, nivel: { color: string; opacidad: number[]; grosor: number[] }, i: number) => {
      // Variación fija por línea: unas quedan un poco más lejos que otras
      const cerca = 0.5 + 0.5 * Math.sin(i * 2.4);
      ctx.beginPath();
      ctx.moveTo(-PASO, ys[0]);
      for (let j = 1; j < ys.length - 1; j++) {
        ctx.quadraticCurveTo((j - 1) * PASO, ys[j], (j - 0.5) * PASO, (ys[j] + ys[j + 1]) / 2);
      }
      ctx.lineWidth = nivel.grosor[0] + (nivel.grosor[1] - nivel.grosor[0]) * cerca;
      ctx.strokeStyle = nivel.color;
      ctx.globalAlpha = nivel.opacidad[0] + (nivel.opacidad[1] - nivel.opacidad[0]) * cerca;
      ctx.stroke();
      if (!brillo) return;
      const y = ys[Math.min(ys.length - 1, Math.max(0, Math.round(luz.x / PASO) + 1))];
      ctx.globalAlpha = AJUSTES.neon.opacidad * luz.fuerza * Math.exp(-(((y - luz.y) / 110) ** 2));
      ctx.strokeStyle = brillo;
      ctx.stroke();
    };
    filamentos.forEach((ys, i) => trazar(ys, AJUSTES.filamento, i));
    lineas.forEach((ys, i) => primarias.includes(i) || trazar(ys, AJUSTES.secundaria, i));
    primarias.forEach((i) => trazar(lineas[i], AJUSTES.primaria, i));
  }
}
