import { ChangeDetectionStrategy, Component, DestroyRef, afterNextRender, computed, inject, input, signal } from '@angular/core';
import { reducirMovimiento } from '../../utils/movimiento';

interface Estilo {
  /** Tamaño relativo al texto de la sección. */
  s: number;
  /** Desplazamiento en em. */
  x: number;
  y: number;
  c: string;
  w: number;
  it: string;
}

/** Cada palabra entra con un tamaño, posición, color y peso distinto. */
const ESTILOS: Estilo[] = [
  { s: 1.0, x: 0, y: 0, c: 'var(--tinta)', w: 400, it: 'normal' },
  { s: 1.6, x: -0.3, y: -0.1, c: 'var(--acento)', w: 300, it: 'italic' },
  { s: 0.72, x: 0.6, y: 0.2, c: 'var(--tinta-3)', w: 500, it: 'normal' },
  { s: 1.3, x: 0.2, y: -0.08, c: 'var(--bosque)', w: 400, it: 'italic' },
  { s: 1.7, x: -0.1, y: 0.08, c: 'var(--tinta)', w: 300, it: 'normal' },
];

/**
 * Kinetic typography: cada golpe cambia la palabra, su tamaño, posición, color y peso.
 * El sitio no tiene audio, así que el ritmo lo marca un temporizador.
 */
@Component({
  selector: 'app-cinetica',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="visualmente-oculto">{{ frase() }}</span>
    <span class="escena" aria-hidden="true">
      @for (item of [actual()]; track item.i) {
        <span
          class="palabra"
          [style.--s]="item.estilo.s"
          [style.--x]="item.estilo.x"
          [style.--y]="item.estilo.y"
          [style.--c]="item.estilo.c"
          [style.--w]="item.estilo.w"
          [style.--it]="item.estilo.it"
          >{{ item.texto }}</span
        >
      }
    </span>
  `,
  styles: `
    :host {
      display: inline-block;
    }
    .escena {
      display: inline-grid;
      min-height: 1.25em;
      align-items: center;
    }
    .palabra {
      grid-area: 1 / 1;
      display: inline-block;
      white-space: nowrap;
      font-size: calc(var(--s) * 1em);
      font-weight: var(--w);
      font-style: var(--it);
      color: var(--c);
      transform: translate(calc(var(--x) * 1em), calc(var(--y) * 1em));
      animation: entrar 0.6s var(--ease) both;
    }
    @keyframes entrar {
      from {
        opacity: 0;
        filter: blur(12px);
        transform: translate(calc(var(--x) * 1em), calc(var(--y) * 1em)) scale(0.85);
      }
    }
  `,
})
export class CineticaComponent {
  readonly palabras = input.required<string[]>();
  readonly frase = computed(() => this.palabras().join(' '));
  readonly intervalo = input(1300);

  private readonly indice = signal(0);
  protected readonly actual = computed(() => {
    const lista = this.palabras();
    const i = this.indice();
    return { i, texto: lista[i % lista.length], estilo: ESTILOS[(i * 2) % ESTILOS.length] };
  });

  constructor() {
    const destruir = inject(DestroyRef);
    afterNextRender(() => {
      if (reducirMovimiento()) return;
      const id = setInterval(() => this.indice.update((v) => v + 1), this.intervalo());
      destruir.onDestroy(() => clearInterval(id));
    });
  }
}
