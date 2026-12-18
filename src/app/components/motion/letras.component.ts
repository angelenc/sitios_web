import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Texto cuyas letras suben y bajan un poquito, cada una a destiempo, como si flotaran.
 * Solo anima `translate` (compositor, sin repintar). Con «reducir movimiento» las letras quedan quietas.
 * `leer=false` cuando el texto completo ya se anuncia aparte (el typewriter lo oculta a mano).
 */
@Component({
  selector: 'app-letras',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (leer()) {
      <span class="visualmente-oculto">{{ texto() }}</span>
    }
    <span aria-hidden="true">
      @for (p of palabras(); track $index) {
        <span class="palabra">
          @for (l of p.letras; track $index) {
            <span class="letra" [style.--i]="p.inicio + $index">{{ l }}</span>
          }
        </span>
        @if (!$last) {
          {{ ' ' }}
        }
      }
    </span>
  `,
  styles: `
    :host {
      display: inline;
    }
    .palabra {
      display: inline-block;
      white-space: nowrap;
    }
    .letra {
      display: inline-block;
      /* delay negativo: arranca ya a media onda, sin esperar; cada letra va 0,25 s detrás de la anterior */
      animation: flotar 3.8s ease-in-out calc(var(--i) * -0.25s) infinite;
    }
    @keyframes flotar {
      0%,
      100% {
        translate: 0 0.03em;
      }
      50% {
        translate: 0 -0.035em;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .letra {
        animation: none;
      }
    }
  `,
})
export class LetrasComponent {
  readonly texto = input.required<string>();
  readonly leer = input(true);

  protected readonly palabras = computed(() => {
    let inicio = 0;
    return this.texto()
      .split(' ')
      .filter(Boolean)
      .map((p) => {
        const letras = [...p];
        const r = { letras, inicio };
        inicio += letras.length + 1;
        return r;
      });
  });
}
