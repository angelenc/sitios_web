import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { Categoria, ColorProducto, Producto } from '../../../models/producto.model';
import { CatalogoService } from '../../../services/catalogo.service';
import { muestraOriginal } from '../../../utils/colores';
import { muestraP3 } from '../../../utils/p3';
import { PrendaRecortadaComponent } from '../../prenda-recortada/prenda-recortada.component';

const RESUMEN: readonly [Categoria, string][] = [
  ['Polos', 'polos'],
  ['Camisas', 'camisas'],
  ['Equipo alimenticio', 'de cocina'],
  ['Gorras', 'gorras'],
];

/** Dos prendas de muestra en vitrina, con sus colores funcionando, y el recuento de todo el catálogo. */
@Component({
  selector: 'app-modelos-categoria',
  imports: [PrendaRecortadaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (p of prendas; track p.slug) {
      <article>
        <div class="vitrina" [style.--tono]="elegido()[p.slug]?.hex ?? p.originales?.[0]">
          <span class="nicho" aria-hidden="true"></span>
          <span class="sombra" aria-hidden="true"></span>
          <app-prenda-recortada [src]="p.recorte!" [alt]="p.nombre" [capas]="p.capas ?? []" [color]="elegido()[p.slug]?.hex ?? null" />
        </div>
        <h3>{{ p.nombre }}</h3>
        <p>{{ p.material }}</p>
        <p>Tallas 28 a 48 y XCH a XXXG · <strong>1 bordado incluido</strong></p>
        <div class="colores" role="group" [attr.aria-label]="'Colores de ' + p.nombre">
          <button type="button" aria-label="Predeterminado" [attr.aria-pressed]="!elegido()[p.slug]" (click)="elegir(p.slug, null)">
            <span class="punto original" [style.background]="muestraOriginal(p)"></span>
          </button>
          @for (c of p.colores; track c.nombre) {
            <button type="button" [attr.aria-label]="c.nombre" [title]="c.nombre" [attr.aria-pressed]="elegido()[p.slug] === c" (click)="elegir(p.slug, c)">
              <span class="punto muestra" [style.--muestra]="c.hex" [style.--muestra-p3]="muestraP3(c.hex)"></span>
            </button>
          }
        </div>
        <a [href]="'/producto/' + p.slug" (click)="ver($event, p.slug)">Ver ficha <span aria-hidden="true">→</span></a>
      </article>
    }
    <ul aria-label="Todo el catálogo">
      @for (r of resumen; track r.nombre) {
        <li><b>{{ r.total }}</b> {{ r.nombre }}</li>
      }
    </ul>
  `,
  styles: `
    :host {
      display: grid;
      grid-template: minmax(0, 1fr) auto / 1fr 1fr;
      gap: 0.6rem 1.25rem;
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
      display: flex;
      justify-content: center;
      width: 100%;
      min-height: 0;
      isolation: isolate;
    }
    /* la hornacina en arco del catálogo, teñida apenas con el color de la prenda */
    .nicho {
      --pared: color-mix(in oklab, var(--tono, #b9ad9b) 18%, #e4dccf);
      position: absolute;
      inset: 0;
      z-index: -1;
      width: min(100%, 300px);
      margin-inline: auto;
      /* arco de medio punto: radio igual a la mitad del ancho */
      border-radius: 999px 999px 12px 12px;
      background:
        radial-gradient(75% 48% at 50% 34%, rgb(255 253 248 / 0.8), transparent),
        linear-gradient(transparent 85%, color-mix(in oklab, var(--pared), #fff 34%) 85%),
        linear-gradient(color-mix(in oklab, var(--pared), #2b241b 9%), var(--pared) 45%);
      box-shadow: inset 0 12px 22px -12px rgb(22 20 17 / 0.4);
    }
    .sombra {
      position: absolute;
      bottom: 6%;
      width: 40%;
      height: 16px;
      border-radius: 50%;
      background: radial-gradient(closest-side, rgb(22 20 17 / 0.4), transparent);
    }
    app-prenda-recortada {
      position: absolute;
      top: 0;
      bottom: 0;
      width: auto;
      height: 100%;
      padding: 3% 0;
    }
    h3 {
      margin-top: 0.5rem;
      font-size: 1.125rem;
      color: var(--tinta);
    }
    p {
      margin: 0;
    }
    .colores {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
    }
    button {
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: transparent;
      cursor: pointer;
    }
    button:focus-visible,
    a:focus-visible {
      outline: 2px solid var(--acento);
      outline-offset: -2px;
    }
    .punto {
      width: 24px;
      height: 24px;
      border-radius: 50%;
      box-shadow: inset 0 0 0 1px rgb(22 20 17 / 0.25);
    }
    [aria-pressed='true'] .punto {
      box-shadow:
        0 0 0 2px var(--tarjeta),
        0 0 0 4px var(--tinta);
    }
    a {
      display: inline-flex;
      align-items: center;
      gap: 0.3rem;
      min-height: 40px;
      padding: 0 1rem;
      font-weight: 600;
      color: var(--pavo);
    }
    ul {
      grid-column: 1 / -1;
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.25rem 1.5rem;
      margin: 0;
      padding: 0.55rem 0 0;
      border-top: 1px dashed rgb(var(--pavo-rgb) / 0.35);
      list-style: none;
      font-size: var(--t-s);
      color: var(--tinta-2);
    }
    li b {
      font-size: 1.125rem;
      color: var(--tinta);
    }
    @media (max-width: 599px) {
      :host {
        grid-template: none / 1fr;
        height: auto;
      }
      .vitrina {
        flex: none;
        height: 280px;
      }
    }
  `,
})
export class ModelosCategoriaComponent {
  /** «Ver ficha»: la salida la hace la bienvenida, con su transición. */
  readonly ficha = output<string>();

  private readonly catalogo = inject(CatalogoService);
  protected readonly prendas = ['polo-trimen', 'camisa-elegant'].map((s) => this.catalogo.porSlug(s)!);
  protected readonly resumen = RESUMEN.map(([categoria, nombre]) => ({ nombre, total: this.catalogo.productos.filter((p) => p.categoria === categoria).length }));
  protected readonly elegido = signal<Partial<Record<string, ColorProducto>>>({});
  protected readonly muestraOriginal = muestraOriginal;
  protected readonly muestraP3 = muestraP3;

  protected elegir(slug: string, color: ColorProducto | null): void {
    this.elegido.update((e) => ({ ...e, [slug]: color ?? undefined }));
  }

  protected ver(e: Event, slug: string): void {
    e.preventDefault();
    this.ficha.emit(`/producto/${slug}`);
  }
}
