import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { CatalogoService } from '../../../services/catalogo.service';
import { deHombre, deMujer } from '../../../utils/tallas';
import { reducirMovimiento } from '../../../utils/movimiento';

const PASO_RECORRIDO = 900;

/** Guía visual de tallas: la prenda crece con la talla, comparación con la anterior y dónde medir. Sin centímetros: el catálogo no los trae. */
@Component({
  selector: 'app-tallas-categoria',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(pointerdown)': 'parar()', '(keydown)': 'parar()' },
  template: `
    <div class="generos" role="group" aria-label="Tallas de">
      @for (g of generos; track g.nombre) {
        <button type="button" [attr.aria-pressed]="genero() === $index" (click)="cambiarGenero($index)">{{ g.nombre }}</button>
      }
    </div>

    <figure class="persona">
      <div class="probador" role="img" [attr.aria-label]="'Playera en talla ' + talla()">
        <div class="prendas">
          @if (anterior() !== null) {
            <span class="antes" [class.delante]="anterior()! < indice()" [style.transform]="escala(anterior()!)" [style.mask-image]="'url(' + foto() + ')'"></span>
          }
          <img [src]="foto()" alt="" [style.transform]="escala(indice())" />
        </div>
        <span class="cinta"><i [style.transform]="'scaleX(' + ancho(indice()) + ')'"></i></span>
      </div>
      <figcaption>
        <output aria-live="polite">{{ talla() }}</output>
        @if (anterior() !== null) {
          <span><i aria-hidden="true"></i>En sombra: talla {{ tallas()[anterior()!] }}</span>
        }
      </figcaption>
    </figure>

    <figure class="medidas">
      <figcaption>Dónde medir</figcaption>
      <svg viewBox="0 0 200 170" aria-hidden="true">
        <path class="plana" [attr.d]="plana" />
        <path class="linea" pathLength="1" style="--i: 0" d="M58 78H142" />
        <path class="linea" pathLength="1" style="--i: 1" d="M124 22V156" />
        <path class="linea" pathLength="1" style="--i: 2" d="M56 32 80 20" />
        <text x="84" y="72">1</text>
        <text x="132" y="122">2</text>
        <text x="52" y="22">3</text>
      </svg>
      <ol>
        <li><b>Pecho</b>: de axila a axila</li>
        <li><b>Largo</b>: del hombro al bajo</li>
        <li><b>Hombro</b>: del cuello a la manga</li>
      </ol>
    </figure>

    <div class="selector">
      <input type="range" aria-label="Talla" min="0" [max]="tallas().length - 1" [value]="indice()" [attr.aria-valuetext]="talla()" (input)="elegir(+$any($event.target).value)" />
      <div class="botones" role="group" aria-label="Elegir talla">
        @for (t of tallas(); track t) {
          <button type="button" [attr.aria-pressed]="indice() === $index" (click)="elegir($index)">{{ t }}</button>
        }
      </div>
      <p>Guía visual. Confirmamos tus medidas al cotizar.</p>
    </div>
  `,
  styles: `
    :host {
      display: grid;
      grid-template: 'generos generos' 'persona medidas' minmax(0, 1fr) 'selector selector' / 1.25fr 1fr;
      gap: 0.4rem 1.5rem;
      height: 100%;
      color: var(--tinta-2);
      font-size: var(--t-s);
    }
    button {
      min-width: 44px;
      min-height: 40px;
      border: 1px solid var(--linea);
      background: #fffdf9;
      font: 600 var(--t-s) / 1 var(--grotesca);
      color: var(--tinta);
      cursor: pointer;
    }
    button:focus-visible,
    input:focus-visible {
      outline: 2px solid var(--acento);
      outline-offset: 2px;
    }
    [aria-pressed='true'] {
      border-color: var(--pavo-profundo);
      background: var(--pavo-profundo);
      color: #fff;
    }
    .generos {
      grid-area: generos;
      display: flex;
      justify-content: center;
    }
    .generos button {
      min-width: 110px;
      border-radius: 999px 0 0 999px;
    }
    .generos button + button {
      border-radius: 0 999px 999px 0;
    }
    figure {
      margin: 0;
      min-height: 0;
    }
    .persona {
      grid-area: persona;
      display: grid;
      grid-template: minmax(0, 1fr) / minmax(0, 1fr) 11rem;
      align-items: center;
    }
    /* Probador en arco, como las vitrinas del catálogo: la prenda real crece desde el cuello */
    .probador {
      container-type: size;
      position: relative;
      justify-self: center;
      width: min(100%, 330px);
      height: 100%;
      overflow: hidden;
      border-radius: 170px 170px 12px 12px;
      background:
        radial-gradient(75% 48% at 50% 34%, rgb(255 253 248 / 0.85), transparent),
        linear-gradient(#cfdcea, #dbe5ef);
      box-shadow: inset 0 12px 20px -12px rgb(22 20 17 / 0.4);
    }
    .prendas {
      position: absolute;
      inset: -3% 0 12px;
    }
    .prendas > * {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      transform-origin: 50% 8%;
      transition: transform 0.55s var(--ease-salida);
    }
    .prendas img {
      z-index: 1;
      object-fit: contain;
      filter: drop-shadow(0 12px 12px rgb(2 24 34 / 0.28));
    }
    /* La talla anterior, en sombra: detrás si era más grande, encima si era más chica */
    .antes {
      background: #c0492b;
      mask: center / contain no-repeat;
      opacity: 0.38;
    }
    .antes.delante {
      z-index: 2;
      opacity: 0.3;
    }
    /* Cinta métrica: el tramo encendido es el ancho de la prenda */
    .cinta {
      position: absolute;
      inset: auto 0 0;
      height: 26px;
      background:
        repeating-linear-gradient(90deg, rgb(22 20 17 / 0.55) 0 1px, transparent 1px 11px) 50% 0 / 100% 8px no-repeat,
        repeating-linear-gradient(90deg, rgb(22 20 17 / 0.7) 0 1.5px, transparent 1.5px 55px) 50% 0 / 100% 15px no-repeat,
        #f3d27a;
    }
    .cinta i {
      position: absolute;
      top: 0;
      left: 50%;
      /* el cuerpo de la prenda mide 0,55 veces el alto del probador */
      width: 55cqh;
      margin-left: -27.5cqh;
      border-top: 5px solid var(--pavo);
      transition: transform 0.55s var(--ease-salida);
    }
    .persona figcaption {
      padding-left: 1rem;
      display: grid;
      gap: 0.4rem;
    }
    output {
      font: 400 3.5rem / 1 var(--serif);
      color: var(--pavo-profundo);
    }
    figcaption i {
      display: inline-block;
      width: 14px;
      height: 14px;
      margin-right: 0.4rem;
      vertical-align: -2px;
      border-radius: 4px;
      background: rgb(192 73 43 / 0.45);
    }
    .medidas {
      grid-area: medidas;
      display: grid;
      grid-template-rows: auto minmax(0, 1fr) auto;
      justify-items: center;
    }
    .medidas figcaption {
      font: 400 1.125rem / 1.3 var(--serif);
      color: var(--tinta);
    }
    .medidas svg {
      width: 100%;
      height: 100%;
    }
    .plana {
      fill: #e8e2d8;
      stroke: var(--tinta-3);
    }
    .linea {
      fill: none;
      stroke: var(--pavo);
      stroke-width: 3px;
      stroke-linecap: round;
    }
    text {
      font: 600 14px var(--sans);
      fill: var(--pavo-profundo);
    }
    ol {
      margin: 0;
      padding-left: 1.2rem;
      line-height: 1.5;
    }
    .selector {
      grid-area: selector;
      display: grid;
      justify-items: center;
      gap: 0.25rem;
    }
    input {
      width: min(100%, 540px);
      height: 40px;
      margin: 0;
      padding: 0;
      border: 0;
      background: transparent;
      accent-color: var(--pavo);
      cursor: pointer;
    }
    .botones {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.3rem;
    }
    .botones button {
      border-radius: 10px;
    }
    p {
      margin: 0;
      font-size: 0.875rem;
    }
    @media (prefers-reduced-motion: no-preference) {
      .linea {
        stroke-dasharray: 1;
        animation: dibuja 0.7s var(--ease-salida) calc(0.35s + var(--i) * 0.55s) both;
      }
    }
    @keyframes dibuja {
      from {
        stroke-dashoffset: 1;
      }
    }
    @media (max-width: 599px) {
      :host {
        grid-template: 'generos' 'persona' 300px 'selector' 'medidas' / 1fr;
        height: auto;
      }
      .persona {
        grid-template-columns: minmax(0, 1fr) 6.5rem;
      }
      .medidas svg {
        height: 170px;
      }
    }
  `,
})
export class TallasCategoriaComponent {
  private readonly catalogo = inject(CatalogoService);
  protected readonly generos = [
    { nombre: 'Hombre', prenda: this.catalogo.porSlug('polo-versa')!, lista: deHombre },
    { nombre: 'Mujer', prenda: this.catalogo.porSlug('polo-mariner')!, lista: deMujer },
  ];
  protected readonly genero = signal(0);
  protected readonly tallas = computed(() => this.generos[this.genero()].lista(this.generos[this.genero()].prenda.tallas));
  protected readonly foto = computed(() => this.generos[this.genero()].prenda.recorte!);
  protected readonly indice = signal(0);
  protected readonly anterior = signal<number | null>(null);
  protected readonly talla = computed(() => this.tallas()[this.indice()]);
  protected readonly plana = 'M80 20q20 16 40 0l34 14 24 40-24 13-12-19v90H58V68L46 87 22 74l24-40z';

  private relojes: number[] = [];

  constructor() {
    // Recorrido breve: chica, grande y se queda en una intermedia
    const n = this.tallas().length;
    const [chica, grande, media] = [Math.round(n * 0.15), Math.round(n * 0.75), Math.floor(n / 2)];
    if (reducirMovimiento()) this.indice.set(media);
    else {
      this.indice.set(chica);
      this.relojes = [grande, media].map((i, k) => window.setTimeout(() => this.ir(i), PASO_RECORRIDO * (k + 1)));
    }
    inject(DestroyRef).onDestroy(() => this.parar());
  }

  protected parar(): void {
    this.relojes.forEach(clearTimeout);
  }

  protected elegir(i: number): void {
    this.parar();
    this.ir(i);
  }

  protected cambiarGenero(g: number): void {
    this.parar();
    this.genero.set(g);
    this.anterior.set(null);
    this.indice.set(Math.floor(this.tallas().length / 2));
  }

  /** Ancho de la prenda, de 0.7 en la talla más chica a 1 en la más grande: solo guía visual. */
  protected ancho(i: number): string {
    return (0.7 + (0.3 * i) / (this.tallas().length - 1)).toFixed(3);
  }

  protected escala(i: number): string {
    return `scale(${this.ancho(i)}, ${(0.84 + (0.16 * i) / (this.tallas().length - 1)).toFixed(3)})`;
  }

  private ir(i: number): void {
    if (i === this.indice()) return;
    this.anterior.set(this.indice());
    this.indice.set(i);
  }
}
