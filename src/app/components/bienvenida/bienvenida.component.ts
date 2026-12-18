import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, afterNextRender, inject, output, signal, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { CatalogoService } from '../../services/catalogo.service';
import { ImantarDirective } from '../../directives/imantar.directive';
import { reducirMovimiento } from '../../utils/movimiento';

const CORTINAS = [0, 1, 2, 3, 4, 5];
/** Radio (px) de la luz que sigue al cursor. */
const RADIO_LUZ = 520;

/**
 * Panel de bienvenida a pantalla completa: fondo azul pavo, acento azul claro y titular que sube línea a línea.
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
  templateUrl: './bienvenida.component.html',
  styleUrl: './bienvenida.component.scss',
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
  private cuadroLuz = 0;
  private readonly resplandor = viewChild.required<ElementRef<HTMLElement>>('resplandor');
  private ruta = '/';
  private inicioY = 0;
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

  /** Mueve la luz que sigue al cursor: solo `transform` de un elemento, una vez por fotograma. */
  luz(e: PointerEvent): void {
    const { clientX, clientY } = e;
    cancelAnimationFrame(this.cuadroLuz);
    this.cuadroLuz = requestAnimationFrame(() => {
      this.resplandor().nativeElement.style.transform = `translate3d(${clientX - RADIO_LUZ}px, ${clientY - RADIO_LUZ}px, 0)`;
    });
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
