import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { deHombre, deMujer } from '../../utils/tallas';

/** Tallas de hombre y de mujer con su figura, como en cada página del catálogo impreso. */
@Component({
  selector: 'app-guia-tallas',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol aria-label="Tallas disponibles">
      @for (l of lineas(); track l.quien) {
        <li>
          <b aria-hidden="true">{{ $index + 1 }}</b>
          <span class="texto"><span>Tallas<span class="visualmente-oculto"> de {{ l.quien }}</span></span> <span>desde {{ l.de }} hasta {{ l.a }}</span></span>
          <svg viewBox="0 0 24 48" aria-hidden="true" focusable="false">
            <circle cx="12" cy="5" r="4.4" />
            @if (l.quien === 'hombre') {
              <path d="M7 11h10a4 4 0 0 1 4 4v12.5a1.7 1.7 0 0 1-3.4 0V17h-.8v28.2a2.1 2.1 0 0 1-4.2 0V29h-1.2v16.2a2.1 2.1 0 0 1-4.2 0V17h-.8v10.5a1.7 1.7 0 0 1-3.4 0V15a4 4 0 0 1 4-4z" />
            } @else {
              <path d="M8.3 11h7.400a3.6 3.6 0 0 1 3.4 2.500l3.7 12a1.6 1.6 0 0 1-3.050.95L16.9 17.200h-.8L20.3 33h-4.100v12.300a1.9 1.9 0 0 1-3.8 0V33h-.8v12.300a1.9 1.9 0 0 1-3.8 0V33H3.700L7.9 17.200h-.8L4.250 26.450a1.6 1.6 0 0 1-3.050-.95l3.7-12A3.6 3.6 0 0 1 8.3 11z" />
            }
          </svg>
        </li>
      }
    </ol>
  `,
  styles: `
    :host {
      display: block;
    }
    ol {
      display: grid;
      gap: 0.6rem;
      width: fit-content;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: grid;
      grid-template-columns: 1rem 1fr 1.25rem;
      align-items: center;
      gap: 0.75rem;
    }
    b {
      color: var(--acento);
      font-size: var(--t-m);
    }
    .texto {
      display: grid;
      font-size: var(--t-xs);
      line-height: 1.3;
      letter-spacing: 0.03em;
      text-transform: uppercase;
      color: var(--tinta-2);
    }
    .texto > :first-child {
      font-weight: 600;
      color: var(--tinta);
    }
    svg {
      width: 1.25rem;
      height: 2.35rem;
      fill: var(--tinta);
    }
  `,
})
export class GuiaTallasComponent {
  readonly tallas = input.required<readonly string[]>();
  protected readonly lineas = computed(() => {
    const [h, m] = [deHombre(this.tallas()), deMujer(this.tallas())];
    return [
      { quien: 'hombre', de: `la ${h[0]}`, a: `la ${h.at(-1)}` },
      { quien: 'mujer', de: m[0], a: m.at(-1) },
    ];
  });
}
