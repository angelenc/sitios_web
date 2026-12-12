import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterNextRender, inject, output, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { CatalogoService } from '../../services/catalogo.service';
import { ImantarDirective } from '../../directives/imantar.directive';
import { reducirMovimiento } from '../../utils/movimiento';

const CORTINAS = [0, 1, 2, 3, 4, 5];

/**
 * Panel de bienvenida a pantalla completa: fondo oscuro, acento neón y titular que sube línea a línea.
 * Al entrar (botón, Escape o rueda) seis cortinas verticales suben en cascada y descubren el catálogo.
 */
@Component({
  selector: 'app-bienvenida',
  imports: [ImantarDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': 'Bienvenida a Uni +',
    '[class.saliendo]': 'saliendo()',
    '(pointermove)': 'luz($event)',
    '(touchstart)': 'tocar($event)',
    '(touchmove)': 'deslizar($event)',
    '(wheel)': 'rueda($event)',
  },
  template: `
    <div class="cortinas" aria-hidden="true">
      @for (i of cortinas; track i) {
        <i [style.--i]="i" (transitionend)="fin($event, i)"></i>
      }
    </div>
    <div class="resplandor" aria-hidden="true"></div>

    <div class="contenido">
      <header class="barra aparece" style="--d: 100">
        <span class="marca">Uni +</span>
      </header>

      <div class="centro">
        <div class="texto-col">
          <p class="mono aparece" style="--d: 250">Catálogo Uni + 2024 · Playeras polo</p>
          <h2>
            <span class="linea"><span style="--d: 350">Qué gusto</span></span>
            <span class="linea"><span style="--d: 480">verte <em>por aquí</em>.</span></span>
          </h2>
          <p class="texto aparece" style="--d: 750">
            Este es nuestro catálogo de playeras polo para equipos y empresas. Tómate tu tiempo: aquí puedes ver cada prenda, probar sus colores y pedir tu cotización sin compromiso.
          </p>
          <div class="acciones aparece" style="--d: 900">
            <button #entrada type="button" class="entrar" appImantar (click)="entrar()">Entrar al catálogo <span aria-hidden="true">→</span></button>
            <button type="button" class="secundaria" (click)="entrar('como-cotizar')">Cómo cotizar</button>
          </div>
          <ul class="datos aparece" style="--d: 1050" aria-label="Lo que encontrarás">
            <li><b>{{ modelos }} modelos</b><span>polo para hombre y mujer</span></li>
            <li><b>Piqué y dry fit</b><span>tela y colores a tu gusto</span></li>
            <li><b>Tallas 28 a 48</b><span>hombre; XCH a XXXG en mujer</span></li>
            <li><b>Bordado incluido</b><span>cotización directa a tu correo</span></li>
          </ul>
        </div>

        @if (polo) {
          <figure class="escena aparece" style="--d: 600">
            <img [src]="polo.recorte" [alt]="'Playera polo ' + polo.nombre" width="640" height="720" fetchpriority="high" />
            <figcaption class="mono">{{ polo.nombre }} · {{ polo.material }}</figcaption>
          </figure>
        }
      </div>

      <p class="mono pista aparece" style="--d: 1200">O desplázate hacia abajo</p>
    </div>
  `,
  styles: `
    :host {
      --neon-vivo: #ff5b2e;
      position: fixed;
      inset: 0;
      z-index: 300;
      display: block;
      overflow: hidden;
      color: var(--papel);
    }

    /* Cortinas: el fondo es una tira de seis paneles que suben escalonados al salir */
    .cortinas {
      position: absolute;
      inset: 0;
      display: flex;
    }
    .cortinas i {
      flex: 1;
      background: var(--bosque);
      /* medio píxel de solape para que no asome una línea entre paneles */
      margin-right: -0.5px;
      transition: transform 0.85s var(--ease-in-out) calc(200ms + var(--i) * 60ms);
    }
    :host(.saliendo) .cortinas i {
      transform: translateY(-101%);
    }

    /* Luz suave que sigue al cursor */
    .resplandor {
      position: absolute;
      inset: 0;
      background: radial-gradient(520px circle at var(--x, 70%) var(--y, 30%), rgb(255 91 46 / 0.2), transparent 70%);
      transition: opacity 0.4s;
    }

    .contenido {
      position: relative;
      display: grid;
      grid-template-rows: auto 1fr auto;
      height: 100%;
      padding: clamp(1.25rem, 4vw, 3rem) clamp(1.25rem, 5vw, 4rem) clamp(1rem, 3vw, 2rem);
      overflow-y: auto;
      transition:
        opacity 0.45s var(--ease),
        transform 0.6s var(--ease);
    }
    :host(.saliendo) .contenido,
    :host(.saliendo) .resplandor {
      opacity: 0;
    }
    :host(.saliendo) .contenido {
      transform: translateY(-4vh);
    }

    .marca {
      font: italic 400 2rem/1 var(--serif);
    }
    .mono {
      font: 500 0.72rem/1.4 var(--mono);
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: rgb(243 239 232 / 0.65);
    }

    .centro {
      display: grid;
      align-content: center;
      gap: 2rem;
      padding-block: 1.5rem;
    }
    .texto-col {
      display: grid;
      justify-items: start;
      gap: 1.4rem;
      min-width: 0;
    }
    .acciones {
      display: flex;
      flex-wrap: wrap;
      gap: 0.75rem;
    }
    .secundaria {
      padding: 1rem 1.4rem;
      border: 1px solid rgb(243 239 232 / 0.35);
      border-radius: 999px;
      background: transparent;
      color: var(--papel);
      font: 600 1rem/1 var(--sans);
      cursor: pointer;
      transition: border-color 0.25s var(--ease), background 0.25s var(--ease);
    }
    .secundaria:hover {
      border-color: var(--papel);
      background: rgb(243 239 232 / 0.08);
    }
    .secundaria:focus-visible {
      outline: 2px solid var(--papel);
      outline-offset: 4px;
    }
    .escena {
      position: relative;
      display: grid;
      place-items: center;
      margin: 0;
      padding: 1.5rem 1rem 1rem;
      border-radius: 28px;
      background: radial-gradient(circle at 50% 40%, rgb(255 91 46 / 0.28), rgb(243 239 232 / 0.06) 70%);
      border: 1px solid rgb(243 239 232 / 0.12);
    }
    .escena img {
      width: auto;
      max-width: 100%;
      max-height: min(46vh, 480px);
      object-fit: contain;
      filter: drop-shadow(0 24px 30px rgb(0 0 0 / 0.45));
    }
    .escena figcaption {
      margin-top: 0.75rem;
      text-align: center;
    }
    @media (min-width: 900px) {
      .centro {
        grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
        align-items: center;
        gap: 3rem;
      }
      .escena img {
        max-height: min(62vh, 560px);
      }
    }
    h2 {
      font: 400 clamp(3rem, 8vw, 7rem) / 0.95 var(--serif);
      letter-spacing: -0.03em;
      font-weight: 400;
    }
    h2 em {
      color: var(--neon-vivo);
      text-shadow:
        0 0 18px rgb(255 91 46 / 0.65),
        0 0 60px rgb(255 91 46 / 0.35);
    }
    .linea {
      display: block;
      overflow: hidden;
      /* el hueco evita recortar los descendentes de la serif */
      padding: 0.04em 0.06em 0.12em 0;
      margin-bottom: -0.1em;
    }
    .linea > span {
      display: block;
      transform: translateY(115%);
      animation: sube 1.1s var(--ease) calc(var(--d) * 1ms) forwards;
    }
    .texto {
      max-width: 44ch;
      font-size: clamp(1rem, 1.6vw, 1.2rem);
      color: rgb(243 239 232 / 0.78);
    }

    .entrar {
      display: inline-flex;
      align-items: center;
      gap: 0.75rem;
      padding: 1rem 1.6rem;
      border: 1px solid var(--neon-vivo);
      border-radius: 999px;
      background: transparent;
      color: var(--papel);
      font: 600 1rem/1 var(--sans);
      cursor: pointer;
      box-shadow:
        0 0 0 0 rgb(255 91 46 / 0),
        inset 0 0 18px rgb(255 91 46 / 0.25);
      transition:
        background 0.35s var(--ease),
        color 0.35s var(--ease),
        box-shadow 0.35s var(--ease);
    }
    .entrar:hover,
    .entrar:focus-visible {
      background: var(--neon-vivo);
      color: #140b07;
      box-shadow:
        0 0 28px 2px rgb(255 91 46 / 0.55),
        inset 0 0 0 rgb(0 0 0 / 0);
    }
    .entrar:focus-visible {
      outline: 2px solid var(--papel);
      outline-offset: 4px;
    }
    .entrar:active {
      scale: 0.97;
    }

    .pista {
      padding-top: 1rem;
    }
    .datos {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
      gap: 0.75rem;
      width: 100%;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .datos li {
      display: grid;
      gap: 0.2rem;
      padding: 0.75rem 0.9rem;
      border-left: 2px solid rgb(255 91 46 / 0.8);
      background: rgb(243 239 232 / 0.05);
      border-radius: 0 12px 12px 0;
      font-size: 0.9rem;
      color: rgb(243 239 232 / 0.78);
    }
    .datos b {
      font-weight: 600;
      font-size: 1rem;
      color: var(--papel);
    }

    .aparece {
      opacity: 0;
      transform: translateY(14px);
      animation: aparece 0.9s var(--ease) calc(var(--d) * 1ms) forwards;
    }

    @keyframes sube {
      to {
        transform: none;
      }
    }
    @keyframes aparece {
      to {
        opacity: 1;
        transform: none;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .linea > span,
      .aparece {
        animation: none;
        transform: none;
        opacity: 1;
      }
      .cortinas i,
      .contenido {
        transition: none;
      }
    }
  `,
})
export class BienvenidaComponent implements OnDestroy {
  /** Se emite al empezar la salida, para que el catálogo arranque su propia entrada a la vez. */
  readonly entrando = output<void>();
  readonly cerrada = output<void>();
  readonly cortinas = CORTINAS;
  readonly saliendo = signal(false);

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly router = inject(Router);
  protected readonly modelos = inject(CatalogoService).productos.length;
  protected readonly polo = inject(CatalogoService).productos.find((p) => p.recorte);
  private fragmento?: string;
  private inicioY = 0;
  private readonly boton = viewChild.required<ElementRef<HTMLButtonElement>>('entrada');

  constructor() {
    // Sin scroll de fondo mientras el panel está abierto; el foco va directo al botón
    document.body.style.overflow = 'hidden';
    afterNextRender(() => this.boton().nativeElement.focus({ preventScroll: true }));
  }

  ngOnDestroy(): void {
    document.body.style.overflow = '';
  }

  luz(e: PointerEvent): void {
    this.el.style.setProperty('--x', `${e.clientX}px`);
    this.el.style.setProperty('--y', `${e.clientY}px`);
  }

  rueda(e: WheelEvent): void {
    if (e.deltaY > 20) this.entrar();
  }

  tocar(e: TouchEvent): void {
    this.inicioY = e.touches[0].clientY;
  }

  /** Deslizar el dedo hacia arriba equivale a desplazarse hacia abajo. */
  deslizar(e: TouchEvent): void {
    if (this.inicioY - e.touches[0].clientY > 40) this.entrar();
  }

  entrar(fragmento?: string): void {
    if (this.saliendo()) return;
    // Tras la transición el catálogo ya es visible: ahí se desplaza al apartado pedido
    if (fragmento) this.fragmento = fragmento;
    this.saliendo.set(true);
    this.entrando.emit();
    // Sin movimiento no hay transición que esperar
    if (reducirMovimiento()) this.cerrar();
  }

  /** La última cortina en subir marca el final de la transición. */
  fin(e: TransitionEvent, i: number): void {
    if (i === CORTINAS.length - 1 && e.propertyName === 'transform') this.cerrar();
  }

  private cerrar(): void {
    this.cerrada.emit();
    if (this.fragmento) setTimeout(() => this.router.navigate(['/'], { fragment: this.fragmento }), 50);
  }
}
