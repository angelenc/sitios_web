import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, inject, input, linkedSignal, output, signal, viewChild } from '@angular/core';
import { CatalogoService } from '../../../services/catalogo.service';
import { reducirMovimiento } from '../../../utils/movimiento';
import { DemoCotizacionComponent } from '../demo-cotizacion/demo-cotizacion.component';
import { APARTADOS, Apartado, PASOS } from './apartados';
import { ModelosCategoriaComponent } from './modelos-categoria.component';
import { TallasCategoriaComponent } from './tallas-categoria.component';
import { TelasCategoriaComponent } from './telas-categoria.component';

const CURVA = 'cubic-bezier(0.22, 1, 0.36, 1)';

/**
 * Ventana de las categorías de la bienvenida y de los pasos del catálogo: un <dialog> modal que nace del botón de camisa pulsado,
 * con las del mismo grupo (las cuatro categorías o los tres pasos para cotizar) como pestañas debajo. Se crea al abrir y se destruye al cerrar.
 */
@Component({
  selector: 'app-ventana-categoria',
  imports: [DemoCotizacionComponent, ModelosCategoriaComponent, TallasCategoriaComponent, TelasCategoriaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ventana-categoria.component.html',
  styleUrl: './ventana-categoria.component.scss',
})
export class VentanaCategoriaComponent {
  readonly inicial = input.required<Apartado>();
  /** Botón de camisa pulsado: de ahí nace la ventana y ahí regresa. */
  readonly origen = input.required<Element>();
  readonly cerrada = output<void>();
  /** La ventana pide entrar al catálogo (a un apartado o a una ficha). */
  readonly salir = output<{ fragmento?: string; ruta?: string }>();

  private readonly modelos = inject(CatalogoService).productos.length;
  private readonly todas: readonly { id: Apartado; titulo: string; corto: string }[] = [
    { id: 'modelos', titulo: `${this.modelos} modelos`, corto: `${this.modelos} modelos` },
    { id: 'telas', titulo: 'Piqué y dry fit', corto: 'Telas' },
    { id: 'tallas', titulo: 'Tallas 28 a 48', corto: 'Tallas' },
    { id: 'bordado', titulo: 'Bordado incluido', corto: 'Bordado' },
    { id: 'modelo', titulo: 'Elige modelo y color', corto: 'Modelo' },
    { id: 'talla', titulo: 'Elige tu talla', corto: 'Talla' },
    { id: 'cotiza', titulo: 'Cotiza en un clic', corto: 'Cotiza' },
  ];
  private readonly grupo = computed<readonly Apartado[]>(() => [APARTADOS, PASOS].find((g) => (g as readonly Apartado[]).includes(this.inicial()))!);
  protected readonly pestanas = computed(() => this.todas.filter((p) => this.grupo().includes(p.id)));
  protected readonly actual = linkedSignal(() => this.inicial());
  protected readonly titulo = computed(() => this.todas.find((p) => p.id === this.actual())!.titulo);
  protected readonly cerrando = signal(false);

  private readonly vista = viewChild.required<ElementRef<HTMLElement>>('vista');
  private readonly dialogo = viewChild.required<ElementRef<HTMLDialogElement>>('dialogo');
  /** Solo cierra el clic que empieza y acaba fuera: arrastrar desde dentro no cuenta. */
  private fuera = false;

  constructor() {
    // La página de atrás no se desplaza, y no salta de lado al desaparecer su barra
    const { overflow, paddingRight } = document.body.style;
    const barra = innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (barra) document.body.style.paddingRight = `${barra}px`;
    inject(DestroyRef).onDestroy(() => Object.assign(document.body.style, { overflow, paddingRight }));
    afterNextRender(() => {
      const d = this.dialogo().nativeElement;
      d.showModal();
      if (!reducirMovimiento()) d.animate([this.enOrigen(), { transform: 'none', opacity: 1 }], { duration: 450, easing: CURVA });
    });
  }

  private enOrigen(): Keyframe {
    const de = this.origen().getBoundingClientRect();
    const a = this.dialogo().nativeElement.getBoundingClientRect();
    const x = de.x + de.width / 2 - (a.x + a.width / 2);
    const y = de.y + de.height / 2 - (a.y + a.height / 2);
    return { transform: `translate(${x}px, ${y}px) scale(0.06)`, opacity: 0 };
  }

  protected cerrar(): void {
    const d = this.dialogo().nativeElement;
    if (this.cerrando()) return;
    if (reducirMovimiento()) return d.close();
    this.cerrando.set(true);
    d.animate([{ transform: 'none', opacity: 1 }, this.enOrigen()], { duration: 280, easing: CURVA, fill: 'forwards' }).finished.then(() => d.close());
  }

  protected escape(e: Event): void {
    e.preventDefault();
    this.cerrar();
  }

  protected abajo(e: Event): void {
    this.fuera = e.target === this.dialogo().nativeElement;
  }

  protected clic(e: Event): void {
    if (this.fuera && e.target === this.dialogo().nativeElement) this.cerrar();
  }

  protected elegir(id: Apartado): void {
    const paso = this.grupo().indexOf(id) - this.grupo().indexOf(this.actual());
    if (!paso) return;
    this.actual.set(id);
    // El contenido entra por el lado hacia el que se avanzó
    if (!reducirMovimiento())
      this.vista().nativeElement.animate([{ transform: `translateX(${Math.sign(paso) * 56}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: CURVA });
  }

  /** Flechas, Inicio y Fin sobre las pestañas: cambian y llevan el foco. */
  protected tecla(e: KeyboardEvent): void {
    const grupo = this.grupo();
    const n = grupo.length;
    const i = grupo.indexOf(this.actual());
    const j = { ArrowLeft: (i + n - 1) % n, ArrowRight: (i + 1) % n, Home: 0, End: n - 1 }[e.key];
    if (j === undefined) return;
    e.preventDefault();
    this.elegir(grupo[j]);
    this.dialogo().nativeElement.querySelector<HTMLElement>(`#pestana-${grupo[j]}`)!.focus();
  }
}
