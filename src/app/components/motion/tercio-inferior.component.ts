import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Lower third: barra inferior con nombre, detalle y un dato.
 * Entra con movimiento al crearse; para repetirla, el padre la vuelve a renderizar.
 */
@Component({
  selector: 'app-tercio-inferior',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tercio">
      <span class="barra" aria-hidden="true"></span>
      <div class="texto">
        <p class="titulo">{{ titulo() }}</p>
        @if (detalle()) {
          <p class="detalle">{{ detalle() }}</p>
        }
      </div>
      @if (dato()) {
        <p class="dato">{{ dato() }}</p>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
    }
    .tercio {
      display: flex;
      align-items: center;
      gap: 0.9rem;
      padding: 0.85rem 1.1rem 0.85rem 0;
      border: 1px solid var(--linea);
      border-radius: 14px;
      background: rgb(251 248 242 / 0.94);
      box-shadow: 0 18px 40px rgb(22 19 15 / 0.08);
      animation: var(--tercio-entrada, entrar 0.3s var(--ease-salida) both);
    }
    .barra {
      align-self: stretch;
      width: 4px;
      margin-left: 0.6rem;
      border-radius: 2px;
      background: var(--acento);
      transform-origin: top;
      animation: var(--tercio-barra, crecer 0.3s var(--ease-salida) both);
    }
    .texto {
      min-width: 0;
    }
    .titulo {
      font-family: var(--serif);
      font-size: var(--t-l);
      line-height: 1.1;
      color: var(--tinta);
    }
    .detalle {
      margin-top: 0.2rem;
      font-family: var(--sans);
      font-size: var(--t-xs);
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--tinta-3);
    }
    .dato {
      margin-left: auto;
      padding-left: 0.5rem;
      font-family: var(--sans);
      font-size: var(--t-xs);
      color: var(--acento);
      white-space: nowrap;
    }
    @keyframes entrar {
      from {
        opacity: 0;
        transform: translateX(-24px);
      }
    }
    @keyframes crecer {
      from {
        transform: scaleY(0);
      }
    }
  `,
})
export class TercioInferiorComponent {
  readonly titulo = input.required<string>();
  readonly detalle = input('');
  readonly dato = input('');
}
