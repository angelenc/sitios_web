import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CatalogoService } from '../../../services/catalogo.service';
import { PrendaRecortadaComponent } from '../../prenda-recortada/prenda-recortada.component';

const TELAS = [
  {
    slug: 'polo-mariner',
    clave: 'pique',
    nombre: 'Piqué',
    texto: 'Tejido con relieve de celdillas pequeñas: se siente con cuerpo y textura. Va bien en el uniforme de diario y de atención al público.',
  },
  {
    slug: 'polo-versa',
    clave: 'dry',
    nombre: 'Dry fit',
    texto: 'Superficie lisa y ligera, pensada para que la humedad se evapore pronto. Conviene cuando hay calor o mucho movimiento.',
  },
];

/** Piqué y dry fit lado a lado: una lupa recorre cada prenda (y sigue al cursor) con una ilustración del tejido. */
@Component({
  selector: 'app-telas-categoria',
  imports: [PrendaRecortadaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (t of telas; track t.slug) {
      <article [class]="t.clave">
        <div class="vitrina" (pointermove)="seguir($event)" (pointerleave)="soltar($event)">
          <app-prenda-recortada [src]="t.prenda.recorte!" [alt]="t.prenda.nombre" />
          <div class="riel" aria-hidden="true">
            <svg class="lupa" viewBox="0 0 120 120">
              @if (t.clave === 'pique') {
                <pattern id="pique" width="20" height="18" patternUnits="userSpaceOnUse">
                  <rect width="20" height="18" fill="#c9c2b4" />
                  @for (c of celdas; track $index) {
                    <g [attr.transform]="c">
                      <path d="M0-8 8.5-3.5 8.5 4 0 8.5-8.5 4-8.5-3.5Z" fill="#f4efe6" />
                      <path d="M-8.5 4 0 8.5 8.5 4 8.5-3.5 0 1Z" fill="#ddd6c8" />
                      <circle r="2.6" fill="#a9a193" />
                    </g>
                  }
                </pattern>
                <rect width="120" height="120" fill="url(#pique)" />
              } @else {
                <pattern id="dry" width="12" height="12" patternUnits="userSpaceOnUse">
                  <rect width="12" height="12" fill="#1558b8" />
                  <path d="M3 0v12M9 0v12" stroke="#4d8be0" stroke-width="3" />
                  <circle cx="6" cy="3" r="1.5" fill="#0a2f66" />
                  <circle cx="0" cy="9" r="1.5" fill="#0a2f66" />
                  <circle cx="12" cy="9" r="1.5" fill="#0a2f66" />
                </pattern>
                <rect width="120" height="120" fill="url(#dry)" />
                @for (g of gotas; track $index) {
                  <g [attr.transform]="'translate(' + g[0] + ' ' + g[1] + ')'">
                    <g class="gota" [style.--i]="$index">
                      <path d="M0-9C4-3 7 0 7 4a7 7 0 0 1-14 0c0-4 3-7 7-13Z" fill="#bfeaff" />
                      <circle cx="-2.5" cy="3" r="2" fill="#fff" />
                    </g>
                  </g>
                }
              }
            </svg>
          </div>
        </div>
        <h3>{{ t.nombre }}</h3>
        <p>{{ t.texto }}</p>
        <p class="dato">{{ t.prenda.nombre }} · {{ t.prenda.material }}</p>
      </article>
    }
    <p class="pie">La lupa muestra una ilustración del tejido, no una fotografía.</p>
  `,
  styles: `
    :host {
      display: grid;
      grid-template: minmax(0, 1fr) auto / 1fr 1fr;
      gap: 0.5rem 1.25rem;
      height: 100%;
    }
    article {
      display: flex;
      flex-direction: column;
      align-items: center;
      min-height: 0;
      text-align: center;
      font-size: var(--t-s);
      line-height: 1.4;
      color: var(--tinta-2);
    }
    .vitrina {
      --prenda-fondo: transparent;
      position: relative;
      flex: 1;
      width: 100%;
      min-height: 0;
      overflow: hidden;
      border-radius: 14px;
      background: radial-gradient(circle at 50% 35%, #fbf8f2, var(--papel-2) 80%);
    }
    app-prenda-recortada {
      position: absolute;
      inset: 0;
      margin: auto;
      width: auto;
      height: 100%;
      padding: 2% 0;
    }
    /* el riel mide lo que la vitrina: sus porcentajes de translate son los de ella */
    .riel {
      position: absolute;
      inset: 0;
      pointer-events: none;
      transform: translate(58%, 42%);
    }
    .lupa {
      position: absolute;
      top: -60px;
      left: -60px;
      width: 120px;
      height: 120px;
      border: 4px solid #fff;
      border-radius: 50%;
      box-shadow:
        0 0 0 2px var(--pavo),
        0 12px 22px -6px rgb(22 20 17 / 0.5);
    }
    h3 {
      margin-top: 0.45rem;
      font-size: 1.125rem;
      color: var(--tinta);
    }
    p {
      margin: 0;
      max-width: 46ch;
    }
    .dato {
      margin-top: 0.2rem;
      font-weight: 600;
      color: var(--pavo);
    }
    .pie {
      grid-column: 1 / -1;
      justify-self: center;
      max-width: none;
      font-size: 0.875rem;
      color: var(--tinta-3);
    }
    @media (prefers-reduced-motion: no-preference) {
      .riel {
        animation: ronda 14s ease-in-out infinite;
      }
      .dry .riel {
        animation-delay: -6s;
      }
      .sigue .riel {
        animation: none;
        transition: transform 0.1s linear;
      }
      .gota {
        animation: evapora 3.2s ease-in calc(var(--i) * -1.07s) infinite;
      }
    }
    .sigue .riel {
      transform: translate(var(--x), var(--y));
    }
    @keyframes ronda {
      0%,
      100% {
        transform: translate(58%, 34%);
      }
      33% {
        transform: translate(40%, 56%);
      }
      66% {
        transform: translate(60%, 68%);
      }
    }
    @keyframes evapora {
      0% {
        opacity: 0;
        transform: scale(0.7);
      }
      20%,
      55% {
        opacity: 1;
        transform: scale(1);
      }
      100% {
        opacity: 0;
        transform: translateY(-14px) scale(0.3);
      }
    }
    @media (max-width: 599px) {
      :host {
        grid-template: none / 1fr;
        height: auto;
      }
      .vitrina {
        flex: none;
        height: 270px;
      }
    }
  `,
})
export class TelasCategoriaComponent {
  private readonly catalogo = inject(CatalogoService);
  protected readonly telas = TELAS.map((t) => ({ ...t, prenda: this.catalogo.porSlug(t.slug)! }));
  protected readonly celdas = ['translate(0 0)', 'translate(20 0)', 'translate(10 9)', 'translate(0 18)', 'translate(20 18)'];
  protected readonly gotas = [[40, 45], [80, 68], [52, 88]];

  protected seguir(e: PointerEvent): void {
    const v = e.currentTarget as HTMLElement;
    const caja = v.getBoundingClientRect();
    // offsetX/Y dependen del hijo tocado, y la ventana puede estar escalándose al abrir
    v.style.setProperty('--x', `${((e.clientX - caja.left) / caja.width) * 100}%`);
    v.style.setProperty('--y', `${((e.clientY - caja.top) / caja.height) * 100}%`);
    v.classList.add('sigue');
  }

  protected soltar(e: Event): void {
    (e.currentTarget as HTMLElement).classList.remove('sigue');
  }
}
