import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject } from '@angular/core';
import { reducirMovimiento } from '../../utils/movimiento';

/** Figuras en una caja de 120x120; solo M/L/C absolutos para poder escalarlas par a par. */
const POLO =
  'M34 108 L34 52 L20 62 L6 40 L40 14 C46 24 56 26 60 28 L60 48 L60 28 C64 26 74 24 80 14 L114 40 L100 62 L86 52 L86 108 L34 108 L34 100 L86 100';
const CINTA =
  'M10 76 L10 40 L110 40 L110 76 L98 76 L98 62 L98 76 L86 76 L86 54 L86 76 L74 76 L74 62 L74 76 L62 76 L62 54 L62 76 L50 76 L50 62 L50 76 L38 76 L38 54 L38 76 L26 76 L26 62 L26 76 L10 76 L110 76';
const SOBRE = 'M10 98 L10 30 L110 30 L60 72 L10 30 L10 98 L110 98 L110 30';
const FIGURAS = [POLO, CINTA, SOBRE];

const limitar = (v: number) => Math.min(1, Math.max(0, v));

/** Hilo que se cose con el scroll y une los tres pasos de «Cómo cotizar». Mide los `.lugar` de su contenedor. */
@Component({
  selector: 'app-hilo-pasos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { 'aria-hidden': 'true' },
  template: `
    <svg focusable="false">
      <path class="tinte" />
      <path class="guia" />
      <path class="hilo" pathLength="1" />
      <g class="aguja">
        <path d="M0 0 L-8 -1.6 L-28 -2.4 C-31 -2 -31 2 -28 2.4 L-8 1.6 Z" />
        <ellipse cx="-24" cy="0" rx="2.8" ry="0.9" />
      </g>
    </svg>
  `,
  styles: `
    :host {
      position: absolute;
      inset: 0;
      pointer-events: none;
      z-index: 1;
    }
    svg {
      width: 100%;
      height: 100%;
      overflow: visible;
    }
    .tinte {
      fill: rgb(var(--acento-rgb) / 0.16);
      opacity: 0;
    }
    .guia,
    .hilo {
      fill: none;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
    .guia {
      stroke: rgb(var(--acento-rgb) / 0.28);
      stroke-width: 1.2px;
      stroke-dasharray: 3 6;
    }
    .hilo {
      stroke: var(--acento);
      stroke-width: 2.2px;
      stroke-dasharray: 1;
      stroke-dashoffset: 1;
    }
    .aguja {
      fill: var(--tinta);
      visibility: hidden;
    }
    ellipse {
      fill: var(--papel);
    }
  `,
})
export class HiloPasosComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  /** Fracción del hilo en la que termina cada figura. */
  private fines: number[] = [];
  private largo = 0;
  private quieta = false;

  constructor() {
    const alDestruir = inject(DestroyRef);
    afterNextRender(() => this.arrancar(alDestruir));
  }

  private arrancar(alDestruir: DestroyRef): void {
    this.quieta = reducirMovimiento();
    let pendiente = 0;
    let enPantalla = false;
    let destruido = false;
    const pedir = () => {
      pendiente ||= requestAnimationFrame(() => {
        pendiente = 0;
        this.pintar();
      });
    };
    const rehacer = () => {
      this.trazar();
      this.pintar();
    };

    const tamano = new ResizeObserver(rehacer);
    tamano.observe(this.host.parentElement!);
    void document.fonts.ready.then(() => destruido || rehacer());
    alDestruir.onDestroy(() => {
      destruido = true;
      tamano.disconnect();
      cancelAnimationFrame(pendiente);
    });
    if (this.quieta) return;

    const control = new AbortController();
    addEventListener('scroll', () => enPantalla && pedir(), { passive: true, signal: control.signal });
    const visible = new IntersectionObserver(([e]) => {
      enPantalla = e.isIntersecting;
      pedir(); // también al salir: queda en el estado final aunque se baje de golpe
    });
    visible.observe(this.host.closest('section')!);
    alDestruir.onDestroy(() => {
      control.abort();
      visible.disconnect();
    });
  }

  private uno<T extends Element>(selector: string): T {
    return this.host.querySelector(selector) as T;
  }

  private trazar(): void {
    const origen = this.host.getBoundingClientRect();
    const lugares = Array.from(this.host.parentElement!.querySelectorAll('.lugar'), (l) => l.getBoundingClientRect());
    if (lugares.length !== FIGURAS.length || !lugares[0].width) return;

    const figuras = FIGURAS.map((figura, i) => {
      const r = lugares[i];
      const s = r.width / 120;
      return figura.replace(/([\d.]+) ([\d.]+)/g, (_, x, y) => `${r.left - origen.left + x * s} ${r.top - origen.top + y * s}`);
    });
    const extremos = figuras.map((d) => {
      const n = d.match(/-?[\d.]+/g)!.map(Number);
      return { x1: n[0], y1: n[1], x2: n[n.length - 2], y2: n[n.length - 1] };
    });

    const hilo = this.uno<SVGPathElement>('.hilo');
    const { x1, y1 } = extremos[0];
    let d = `M0 ${y1 + 8} C${x1 / 2} ${y1 + 8} ${x1 / 2} ${y1} ${x1} ${y1}`;
    const largos: number[] = [];
    figuras.forEach((figura, i) => {
      if (i) {
        const { x2: ax, y2: ay } = extremos[i - 1];
        const { x1: bx, y1: by } = extremos[i];
        const dx = (bx - ax) / 2;
        const dy = (by - ay) / 2;
        d +=
          lugares[i].top > lugares[i - 1].bottom
            ? ` C${ax} ${ay + dy} ${bx} ${by - dy} ${bx} ${by}`
            : ` C${ax + dx} ${ay} ${bx - dx} ${by} ${bx} ${by}`;
      }
      d += figura.replace(/^M[\d.]+ [\d.]+/, '');
      hilo.setAttribute('d', d);
      largos.push(hilo.getTotalLength());
    });
    this.largo = largos[largos.length - 1];
    this.fines = largos.map((l) => l / this.largo);
    this.uno('.guia').setAttribute('d', d);
    this.uno('.tinte').setAttribute('d', figuras[0]);
  }

  private progreso(): number {
    if (this.quieta) return 1;
    const H = innerHeight;
    const pin = this.host.closest<HTMLElement>('.pin')!;
    if (getComputedStyle(pin).position === 'sticky') {
      const seccion = this.host.closest('section')!.getBoundingClientRect();
      // termina al 88 % del recorrido fijado: queda un momento completo y quieto
      return limitar((0.5 * H - seccion.top) / (0.5 * H + 0.88 * (seccion.height - pin.offsetHeight)));
    }
    const lista = this.host.parentElement!.getBoundingClientRect();
    // si la página no da para subir tanto, el final se adelanta al último punto alcanzable
    const masArriba = lista.top - (document.documentElement.scrollHeight - H - scrollY);
    const fin = Math.max(0.7 * H - lista.height, masArriba);
    return limitar((0.7 * H - lista.top) / Math.max(1, 0.7 * H - fin));
  }

  private pintar(): void {
    if (!this.largo) return;
    const p = this.progreso();
    const hilo = this.uno<SVGPathElement>('.hilo');
    hilo.style.strokeDashoffset = String(1 - p);
    this.uno<SVGPathElement>('.tinte').style.opacity = String(limitar((p / this.fines[0] - 0.85) / 0.15));
    this.host.parentElement!.querySelectorAll('li').forEach((li, i) => li.classList.toggle('cosido', p >= this.fines[i] - 0.001));

    const aguja = this.uno<SVGGElement>('.aguja');
    const visible = p > 0 && p < 1;
    aguja.style.visibility = visible ? 'visible' : 'hidden';
    if (!visible) return;
    const punta = hilo.getPointAtLength(p * this.largo);
    const atras = hilo.getPointAtLength(Math.max(0, p * this.largo - 14));
    const giro = (Math.atan2(punta.y - atras.y, punta.x - atras.x) * 180) / Math.PI;
    aguja.setAttribute('transform', `translate(${punta.x} ${punta.y}) rotate(${giro})`);
  }
}
