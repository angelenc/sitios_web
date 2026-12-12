import { ChangeDetectionStrategy, Component, effect, input, signal, untracked } from '@angular/core';
import { reducirMovimiento } from '../../utils/movimiento';

/**
 * Typewriter: escribe el texto letra por letra con cursor.
 * El texto completo queda oculto para lectores de pantalla; lo visible va aria-hidden.
 */
@Component({
  selector: 'app-escribir',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="visualmente-oculto">{{ texto() }}</span>
    <span aria-hidden="true">{{ mostrado() }}</span>
    @if (mostrado().length < texto().length) {
      <span class="cursor" aria-hidden="true"></span>
    }
  `,
  styles: `
    :host {
      display: inline;
    }
    .cursor {
      display: inline-block;
      width: 0.07em;
      height: 0.86em;
      margin-left: 0.06em;
      vertical-align: -0.06em;
      background: currentColor;
      animation: parpadeo 0.9s steps(1) infinite;
    }
    @keyframes parpadeo {
      50% {
        opacity: 0;
      }
    }
  `,
})
export class EscribirComponent {
  readonly texto = input.required<string>();
  readonly velocidad = input(48);
  readonly retraso = input(300);

  protected readonly mostrado = signal('');

  constructor() {
    effect((limpiar) => {
      const completo = this.texto();
      const { velocidad, retraso } = untracked(() => ({ velocidad: this.velocidad(), retraso: this.retraso() }));

      if (reducirMovimiento()) {
        this.mostrado.set(completo);
        return;
      }

      let i = 0;
      let temporizador: ReturnType<typeof setTimeout>;
      const escribir = () => {
        i++;
        this.mostrado.set(completo.slice(0, i));
        if (i < completo.length) temporizador = setTimeout(escribir, velocidad);
      };

      this.mostrado.set('');
      temporizador = setTimeout(escribir, retraso);
      limpiar(() => clearTimeout(temporizador));
    });
  }
}
