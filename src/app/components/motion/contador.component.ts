import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, inject, input, signal } from '@angular/core';
import { reducirMovimiento } from '../../utils/movimiento';

/** Counter animado: sube desde 0 hasta el valor cuando entra en pantalla. */
@Component({
  selector: 'app-contador',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="cifra" aria-hidden="true">{{ mostrado() }}<span class="sufijo">{{ sufijo() }}</span></span>
    <span class="visualmente-oculto">{{ valor() }}{{ sufijo() }}</span>
  `,
  styles: `
    :host {
      display: inline-block;
    }
    .cifra {
      display: inline-block;
      font-family: var(--mono);
      font-size: clamp(2.6rem, 5vw, 4.2rem);
      font-variant-numeric: tabular-nums;
      line-height: 1;
      letter-spacing: -0.03em;
    }
    .sufijo {
      font-size: 0.5em;
      margin-left: 0.04em;
      vertical-align: top;
    }
  `,
})
export class ContadorComponent {
  readonly valor = input.required<number>();
  readonly sufijo = input('');
  readonly duracion = input(1600);

  protected readonly mostrado = signal(0);

  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private frame = 0;

  constructor() {
    const destruir = inject(DestroyRef);
    afterNextRender(() => {
      const final = this.valor();
      if (reducirMovimiento()) {
        this.mostrado.set(final);
        return;
      }
      const observador = new IntersectionObserver(
        ([entrada]) => {
          if (!entrada.isIntersecting) return;
          observador.disconnect();
          this.contar(final);
        },
        { threshold: 0.6 },
      );
      observador.observe(this.elemento.nativeElement);
      destruir.onDestroy(() => {
        observador.disconnect();
        cancelAnimationFrame(this.frame);
      });
    });
  }

  private contar(final: number): void {
    const inicio = performance.now();
    const duracion = this.duracion();
    const paso = (ahora: number) => {
      const t = Math.min(1, (ahora - inicio) / duracion);
      this.mostrado.set(Math.round(final * (1 - Math.pow(1 - t, 3))));
      if (t < 1) this.frame = requestAnimationFrame(paso);
    };
    this.frame = requestAnimationFrame(paso);
  }
}
