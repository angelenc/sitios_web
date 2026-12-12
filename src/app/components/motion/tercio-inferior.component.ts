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
      background: rgb(251 248 242 / 0.86);
      backdrop-filter: blur(10px) saturate(1.1);
      box-shadow: 0 18px 40px rgb(22 19 15 / 0.08);
      animation: var(--tercio-entrada, entrar 0.7s var(--ease) 0.1s both);
    }
    .barra {
      align-self: stretch;
      width: 4px;
      margin-left: 0.6rem;
      border-radius: 2px;
      background: var(--acento);
      transform-origin: top;
      animation: var(--tercio-barra, crecer 0.6s var(--ease) 0.25s both);
    }
    .texto {
      min-width: 0;
    }
    .titulo {
      font-family: var(--serif);
      font-size: 1.35rem;
      line-height: 1.1;
      color: var(--tinta);
    }
    .detalle {
      margin-top: 0.2rem;
      font-family: var(--mono);
      font-size: 0.7rem;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--tinta-3);
    }
    .dato {
      margin-left: auto;
      padding-left: 0.5rem;
      font-family: var(--mono);
      font-size: 0.78rem;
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
