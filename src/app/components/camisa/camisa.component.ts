import { Component, ElementRef, computed, effect, input, signal, untracked, viewChild } from '@angular/core';
import { Corte } from '../../models/producto.model';
import { oscurecer } from '../../utils/color';

const RADIO_MAX = 420;
const DURACION_ONDA = 900;

// Silueta de manga corta, dibujada en un viewBox 400x440. Todas las prendas comparten forma base.
const SILUETA =
  'M150 40 L120 52 L40 118 L78 176 L108 158 L108 392 Q108 404 120 406 L280 406 Q292 404 292 392 L292 158 L322 176 L360 118 L280 52 L250 40 Q200 78 150 40 Z';
const OJALES_CAMISA = [138, 178, 218, 258, 298, 338, 378];

let secuencia = 0;

@Component({
  selector: 'app-camisa',
  template: `
    <svg class="camisa" viewBox="0 0 400 440" role="img" [attr.aria-label]="etiqueta()">
      <defs>
        <linearGradient [attr.id]="id + '-luz'" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stop-color="#fff" stop-opacity=".34" />
          <stop offset=".36" stop-color="#fff" stop-opacity="0" />
          <stop offset=".78" stop-color="#000" stop-opacity="0" />
          <stop offset="1" stop-color="#000" stop-opacity=".26" />
        </linearGradient>
        <clipPath [attr.id]="id + '-onda'">
          <circle #onda cx="200" cy="170" r="0" />
        </clipPath>
      </defs>

      <ellipse class="piso" cx="200" cy="414" rx="132" ry="10" />
      <path class="cuerpo" [style.fill]="base() || color()" [attr.d]="silueta" />
      <path [attr.d]="silueta" [style.fill]="capa() || color()" [attr.clip-path]="'url(#' + id + '-onda)'" />
      <path [attr.d]="silueta" [attr.fill]="'url(#' + id + '-luz)'" />

      @if (corte() === 'camiseta') {
        <path class="cuello" [style.stroke]="sombra()" d="M150 40 Q200 82 250 40" />
      } @else {
        <path class="solapa" [style.fill]="sombra()" d="M150 40 L172 106 L196 98 L182 48 Z" />
        <path class="solapa" [style.fill]="sombra()" d="M250 40 L228 106 L204 98 L218 48 Z" />
        @if (corte() === 'polo') {
          <rect class="placket" [style.fill]="sombra()" x="195" y="98" width="10" height="84" rx="2" />
          <circle class="ojal" cx="200" cy="118" r="2.6" />
          <circle class="ojal" cx="200" cy="148" r="2.6" />
        } @else {
          <rect class="placket" [style.fill]="sombra()" x="197" y="98" width="6" height="306" rx="2" />
          @for (y of ojales; track y) {
            <circle class="ojal" cx="200" [attr.cy]="y" r="2.4" />
          }
        }
      }
    </svg>
  `,
  styles: `
    :host {
      display: block;
    }
    .camisa {
      display: block;
      width: 100%;
      height: auto;
      overflow: visible;
      filter: drop-shadow(0 28px 28px rgb(22 19 15 / 0.14));
    }
    .piso {
      fill: rgb(22 19 15 / 0.16);
    }
    .solapa,
    .placket {
      transition: fill 0.7s cubic-bezier(0.2, 0.7, 0.2, 1);
    }
    .cuello {
      fill: none;
      stroke-width: 9;
      stroke-linecap: round;
      transition: stroke 0.7s cubic-bezier(0.2, 0.7, 0.2, 1);
    }
    .ojal {
      fill: rgb(255 255 255 / 0.6);
    }
  `,
})
export class CamisaComponent {
  readonly color = input.required<string>();
  readonly corte = input<Corte>('camiseta');
  readonly nombre = input('');

  protected readonly id = `camisa-${++secuencia}`;
  protected readonly silueta = SILUETA;
  protected readonly ojales = OJALES_CAMISA;
  /** Color que ya cubre toda la prenda. */
  protected readonly base = signal('');
  /** Color que se extiende como onda sobre `base`. */
  protected readonly capa = signal('');
  protected readonly sombra = computed(() => oscurecer(this.base() || this.color(), 0.16));
  protected readonly etiqueta = computed(() => `Vista previa en color ${this.nombre()}`);

  private readonly onda = viewChild.required<ElementRef<SVGCircleElement>>('onda');
  private cuadro = 0;

  constructor() {
    effect(() => {
      const nuevo = this.color();
      untracked(() => this.cambiarColor(nuevo));
    });
  }

  private cambiarColor(nuevo: string): void {
    if (!this.capa()) {
      this.base.set(nuevo);
      this.capa.set(nuevo);
      return;
    }
    if (nuevo === this.capa()) return;

    // Si una onda estaba en curso, el color que se ve ahora pasa a ser la base
    cancelAnimationFrame(this.cuadro);
    this.base.set(this.capa());
    this.capa.set(nuevo);

    const circulo = this.onda().nativeElement;
    circulo.setAttribute('r', '0');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.base.set(nuevo);
      circulo.setAttribute('r', String(RADIO_MAX));
      return;
    }

    const inicio = performance.now();
    const paso = (ahora: number) => {
      const t = Math.min(1, (ahora - inicio) / DURACION_ONDA);
      // ease-out quártica: arranque rápido, asentamiento suave
      circulo.setAttribute('r', String(RADIO_MAX * (1 - Math.pow(1 - t, 4))));
      if (t < 1) {
        this.cuadro = requestAnimationFrame(paso);
      } else {
        this.base.set(nuevo);
      }
    };
    this.cuadro = requestAnimationFrame(paso);
  }
}
