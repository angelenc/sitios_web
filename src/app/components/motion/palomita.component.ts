import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Palomita de «listo» que se dibuja al aparecer. Hereda el color del texto.
 * Con `repetir` se vuelve a trazar cada 6 s, escalonada con la variable CSS `--retraso`.
 */
@Component({
  selector: 'app-palomita',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class.repetir]': 'repetir()' },
  template: `
    <svg viewBox="0 0 48 48" [attr.width]="tamano()" [attr.height]="tamano()" fill="none" stroke="currentColor" [attr.stroke-width]="tamano() < 32 ? 5 : 3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="24" cy="24" r="21" pathLength="1" transform="rotate(-90 24 24)" />
      <path d="M15 24.5l6.5 6.5L34 18" pathLength="1" />
    </svg>
  `,
  styles: `
    :host {
      display: block;
      margin-bottom: 0.75rem;
    }
    svg {
      display: block;
    }
    @media (prefers-reduced-motion: no-preference) {
      circle,
      path {
        stroke-dasharray: 1;
        animation: trazar 0.5s var(--ease-in-out) 0.15s backwards;
      }
      path {
        animation: trazar 0.3s var(--ease-salida) 0.6s backwards;
      }
      :host(.repetir) svg {
        animation: saltar 6s var(--ease-salida) var(--retraso, 0s) infinite;
      }
      :host(.repetir) circle {
        animation: trazar-circulo 6s var(--ease-salida) var(--retraso, 0s) infinite backwards;
      }
      :host(.repetir) path {
        animation: trazar-marca 6s var(--ease-salida) var(--retraso, 0s) infinite backwards;
      }
    }
    @keyframes trazar {
      from {
        stroke-dashoffset: 1;
        opacity: 0;
      }
      1% {
        opacity: 1;
      }
    }
    @keyframes trazar-circulo {
      0% {
        stroke-dashoffset: 1;
        opacity: 0;
      }
      0.2% {
        opacity: 1;
      }
      8%,
      100% {
        stroke-dashoffset: 0;
      }
    }
    @keyframes trazar-marca {
      0%,
      7% {
        stroke-dashoffset: 1;
        opacity: 0;
      }
      7.2% {
        opacity: 1;
      }
      12%,
      100% {
        stroke-dashoffset: 0;
      }
    }
    @keyframes saltar {
      0%,
      12%,
      22%,
      100% {
        transform: scale(1);
      }
      17% {
        transform: scale(1.12);
      }
    }
  `,
})
export class PalomitaComponent {
  readonly tamano = input(48);
  readonly repetir = input(false);
}
