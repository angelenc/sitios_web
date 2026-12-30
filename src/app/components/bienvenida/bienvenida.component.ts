import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterNextRender, inject, output, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router } from '@angular/router';
import { CatalogoService } from '../../services/catalogo.service';
import { ImantarDirective } from '../../directives/imantar.directive';
import { CarruselPrendasComponent } from './carrusel-prendas/carrusel-prendas.component';
import { FondoHilosComponent } from './fondo-hilos/fondo-hilos.component';
import { FranjaDatosComponent } from './franja-datos/franja-datos.component';
import { SignoEstrellaComponent } from './signo-estrella/signo-estrella.component';
import { TituloLuzComponent } from './titulo-luz/titulo-luz.component';
import { Apartado } from './ventana-categoria/apartados';
import { VentanaCategoriaComponent } from './ventana-categoria/ventana-categoria.component';
import { reducirMovimiento } from '../../utils/movimiento';

const CORTINAS = [0, 1, 2, 3, 4, 5];
/** Radio (px) de la luz que sigue al cursor. */
const RADIO_LUZ = 520;

/**
 * Panel de bienvenida a pantalla completa: fondo azul pavo, acento azul claro y titular que sube línea a línea.
 * Solo se entra pulsando un botón (no con la rueda ni deslizando el dedo): seis cortinas verticales suben en cascada y descubren el catálogo.
 */
@Component({
  selector: 'app-bienvenida',
  imports: [NgTemplateOutlet, ImantarDirective, CarruselPrendasComponent, FondoHilosComponent, FranjaDatosComponent, SignoEstrellaComponent, TituloLuzComponent, VentanaCategoriaComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    role: 'dialog',
    'aria-modal': 'true',
    'aria-label': 'Bienvenida a Uni +',
    '[class.saliendo]': 'saliendo()',
    '(pointermove)': 'luz($event)',
  },
  templateUrl: './bienvenida.component.html',
  styleUrl: './bienvenida.component.scss',
})
export class BienvenidaComponent implements OnDestroy {
  /** Se emite al empezar la salida, para que el catálogo arranque su propia entrada a la vez. */
  readonly entrando = output<void>();
  readonly cerrada = output<void>();
  readonly cortinas = CORTINAS;
  readonly estela = [9, 8, 7, 6, 5, 4, 3, 2, 1, 0];
  readonly saliendo = signal(false);

  readonly ventana = signal<{ categoria: Apartado; origen: Element; boton: HTMLButtonElement } | null>(null);
  private readonly contenido = viewChild.required<ElementRef<HTMLElement>>('contenido');
  private pausadas: Animation[] = [];

  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly router = inject(Router);
  protected readonly modelos = inject(CatalogoService).productos.length;
  private fragmento?: string;
  private cuadroLuz = 0;
  private readonly resplandor = viewChild.required<ElementRef<HTMLElement>>('resplandor');
  private ruta = '/';
  private readonly boton = viewChild.required<ElementRef<HTMLButtonElement>>('entrada');

  constructor() {
    // Sin scroll de fondo mientras el panel está abierto; el foco va directo al botón
    document.body.style.overflow = 'hidden';
    afterNextRender(() => this.boton().nativeElement.focus({ preventScroll: true }));
  }

  ngOnDestroy(): void {
    cancelAnimationFrame(this.cuadroLuz);
    document.body.style.overflow = '';
  }

  /** Mueve la luz que sigue al cursor (y la del botón del menú señalado), una vez por fotograma. */
  luz(e: PointerEvent): void {
    const { clientX, clientY } = e;
    const boton = (e.target as Element).closest<HTMLElement>('.menu button');
    cancelAnimationFrame(this.cuadroLuz);
    // detrás del velo desenfocado cada movimiento obligaría a repintarlo
    if (this.ventana()) return;
    this.cuadroLuz = requestAnimationFrame(() => {
      this.resplandor().nativeElement.style.transform = `translate3d(${clientX - RADIO_LUZ}px, ${clientY - RADIO_LUZ}px, 0)`;
      if (!boton) return;
      const caja = boton.getBoundingClientRect();
      boton.style.setProperty('--x', `${clientX - caja.left}px`);
      boton.style.setProperty('--y', `${clientY - caja.top}px`);
    });
  }

  /** Abre la ventana de una categoría y deja quieta la bienvenida: solo se anima lo que se está viendo. */
  abrirVentana({ categoria, boton }: { categoria: Apartado; boton: HTMLButtonElement }): void {
    this.pausadas = this.contenido()
      .nativeElement.getAnimations({ subtree: true })
      .filter((a) => a instanceof CSSAnimation && a.playState === 'running');
    this.pausadas.forEach((a) => a.pause());
    this.ventana.set({ categoria, boton, origen: boton.parentElement!.querySelector('.broche') ?? boton });
  }

  cerrarVentana(): void {
    const boton = this.ventana()?.boton;
    this.ventana.set(null);
    this.pausadas.forEach((a) => a.play());
    boton?.focus({ preventScroll: true });
  }

  salirDeVentana({ fragmento, ruta }: { fragmento?: string; ruta?: string }): void {
    this.cerrarVentana();
    this.entrar(fragmento, ruta);
  }

  entrar(fragmento?: string, ruta = '/'): void {
    if (this.saliendo()) return;
    // Tras la transición la página ya es visible: ahí se navega a la ruta o se desplaza al apartado pedido
    if (fragmento) this.fragmento = fragmento;
    this.ruta = ruta;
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
    if (this.fragmento || this.ruta !== '/') setTimeout(() => this.router.navigate([this.ruta], { fragment: this.fragmento }), 50);
  }
}
