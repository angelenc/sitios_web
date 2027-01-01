import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { Producto } from '../../../models/producto.model';
import { CatalogoService } from '../../../services/catalogo.service';
import { reducirMovimiento } from '../../../utils/movimiento';

/** Elegidas a mano: colores bien distintos entre una y la siguiente, y solo recortes sin el cuello del maniquí (todas las Oxford lo muestran). */
const SLUGS = ['polo-trimen', 'chaleco-seguridad-lima', 'polo-versa', 'chamarra-paris', 'polo-just', 'polo-payis', 'chaleco-minet', 'polo-clintec'];
/** Su foto trae más margen abajo que las demás: se baja para que todas queden igual de cerca del nombre. */
const BAJAR: Record<string, string> = { 'polo-payis': '0 3.1%' };
const PERIODO = 3000;

/**
 * Prendas que se relevan cada 3 s: la actual se desliza un poco a la izquierda y la siguiente entra por la derecha.
 * No cambia hasta que la siguiente imagen está decodificada, y solo pide una por adelantado.
 */
@Component({
  selector: 'app-carrusel-prendas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <figure (pointerenter)="encima.set(true)" (pointerleave)="encima.set(false)">
      <div class="pista">
        <!-- Entrada y levitación van en cajas distintas de las imágenes: no chocan con entra/sale ni se reinician al cambiar -->
        <div class="shirt-enter">
          <div class="flota">
            @for (p of visibles(); track p.slug) {
              <img
                [class.entra]="p === actual() && anterior()"
                [class.sale]="p !== actual()"
                [style.translate]="bajar[p.slug]"
                [src]="p.recorte"
                [alt]="p === actual() ? p.nombre : ''"
                width="800"
                height="1000"
                [attr.fetchpriority]="anterior() ? null : 'high'"
              />
            }
          </div>
        </div>
      </div>
      <figcaption>
        <strong>{{ actual().nombre }}</strong>
        <span>{{ actual().material === 'Tela por confirmar' ? actual().categoria : actual().material }}</span>
      </figcaption>
    </figure>
  `,
  styles: `
    :host {
      display: block;
      min-width: 0;
      /* en pantallas angostas usa todo el ancho, márgenes incluidos */
      --orilla: clamp(1.25rem, 5vw, 4rem);
      --sube: 0rem;
      margin: calc(-1 * var(--sube)) calc(-1 * var(--orilla)) 0;
    }
    @media (min-width: 900px) {
      :host {
        /* aprovecha el hueco que deja el menú, que está al centro */
        --orilla: 0rem;
        --sube: 8.25rem;
      }
    }
    figure {
      display: grid;
      justify-items: center;
      /* la prenda no puede ensanchar la columna */
      grid-template-columns: minmax(0, 1fr);
      margin: 0;
      text-align: center;
    }
    /* Caja fija (las prendas son 800×1000): no hay saltos de altura al cambiar */
    .pista {
      position: relative;
      height: min(66vh, 100vh - 17rem, 720px);
      max-width: 100%;
      aspect-ratio: 4 / 5;
      background: radial-gradient(closest-side, rgb(var(--cielo-rgb) / 0.2), transparent);
    }
    .shirt-enter,
    .flota {
      position: absolute;
      inset: 0;
    }
    /* Caja 4:5 asentada abajo: si la columna es angosta, la prenda no queda flotando a media altura */
    .shirt-enter {
      top: auto;
      aspect-ratio: 4 / 5;
    }
    .shirt-enter {
      animation: prenda 0.9s var(--ease-salida) 0.2s both;
    }
    /* empieza al terminar la entrada; arranca y acaba en 0, sin salto */
    .flota {
      animation: flota 7s ease-in-out 1.1s infinite;
    }
    figcaption {
      animation: fundido 0.9s var(--ease-salida) 0.2s both;
    }
    @keyframes prenda {
      from {
        opacity: 0;
        transform: scale(0.96);
      }
    }
    @keyframes flota {
      50% {
        transform: translateY(-8px);
      }
    }
    @keyframes fundido {
      from {
        opacity: 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .shirt-enter,
      .flota,
      figcaption {
        animation: none;
      }
    }
    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: contain;
      /* baja el margen transparente de los webp (el menor de las 8 es 90 de 1000 px); translate no choca con entra/sale */
      translate: 0 9%;
      filter: drop-shadow(0 22px 26px rgb(0 0 0 / 0.45));
    }
    .entra {
      /* entra un poco después: así las dos prendas casi no se ven encimadas */
      animation: entra 0.58s var(--ease-salida) 0.12s both;
    }
    .sale {
      animation: sale 0.4s var(--ease-salida) both;
    }
    @keyframes entra {
      from {
        opacity: 0;
        transform: translateX(16%);
      }
    }
    @keyframes sale {
      to {
        opacity: 0;
        transform: translateX(-12%);
      }
    }
    figcaption {
      container-type: inline-size;
      width: 100%;
      box-sizing: border-box;
      display: grid;
      align-content: start;
      gap: 0.1rem;
      /* hueco para dos líneas de nombre y dos de tela: la columna no salta al cambiar */
      min-height: 5.5rem;
      margin-top: 1.125rem;
      padding-inline: 0.5rem;
    }
    strong {
      /* el nombre más largo cabe siempre en una línea: así la prenda no salta al cambiar */
      font: 600 min(var(--t-l) * 1.3, 9.2cqi) / 1.2 var(--grotesca);
      white-space: nowrap;
      color: #fff;
    }
    span {
      font: 400 calc(var(--t-m) * 1.25) / 1.35 var(--grotesca);
      color: #e9f4f8;
    }
  `,
  host: { '(document:visibilitychange)': 'oculta.set(document.hidden)' },
})
export class CarruselPrendasComponent {
  readonly detenido = input(false);

  protected readonly document = document;
  protected readonly bajar = BAJAR;
  private readonly quieto = reducirMovimiento();
  private readonly prendas: readonly Producto[];
  private readonly indice = signal(0);
  protected readonly anterior = signal<Producto | null>(null);
  protected readonly actual = computed(() => this.prendas[this.indice()]);
  protected readonly visibles = computed(() => {
    const antes = this.anterior();
    return antes ? [antes, this.actual()] : [this.actual()];
  });

  protected readonly encima = signal(false);
  protected readonly oculta = signal(document.hidden);

  constructor() {
    const catalogo = inject(CatalogoService);
    this.prendas = SLUGS.map((slug) => catalogo.porSlug(slug)!);

    let turno = 0;
    let espera = 0;
    const cancelar = () => {
      turno++;
      clearTimeout(espera);
    };
    effect(() => {
      cancelar();
      const indice = this.indice();
      if (this.quieto || this.detenido() || this.encima() || this.oculta()) return;
      const mio = turno;
      const siguiente = (indice + 1) % this.prendas.length;
      const imagen = new Image();
      imagen.src = this.prendas[siguiente].recorte!;
      // Se pide ya, para que a los 3 s esté lista; si tarda más, se espera a ella
      const lista = imagen.decode();
      lista.catch(() => {});
      espera = window.setTimeout(async () => {
        try {
          await lista;
        } catch {
          return; // sin imagen no se cambia; al volver a pasar el cursor o la pestaña se reintenta
        }
        if (mio !== turno) return;
        this.anterior.set(this.actual());
        this.indice.set(siguiente);
      }, PERIODO);
    });
    inject(DestroyRef).onDestroy(cancelar);
  }

}
