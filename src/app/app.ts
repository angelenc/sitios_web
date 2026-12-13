import { Component, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { WelcomePanelComponent } from './components/welcome-panel/welcome-panel.component';

const CLAVE_BIENVENIDA = 'uni-bienvenida';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, WelcomePanelComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  host: {
    /* Impide arrastrar la foto a otra pestaña o programa y el menú "Guardar imagen" */
    '(dragstart)': 'bloquearImagen($event)',
    '(contextmenu)': 'bloquearImagen($event)',
  },
})
export class App {
  /** La bienvenida sale una vez por sesión y solo al entrar por la portada (no al abrir una prenda directa). */
  /** Verdadero mientras las cortinas suben: el catálogo se asienta a la vez. */
  readonly entrando = signal(false);
  readonly bienvenida = signal(location.pathname === '/' && !sessionStorage.getItem(CLAVE_BIENVENIDA));

  cerrarBienvenida(): void {
    sessionStorage.setItem(CLAVE_BIENVENIDA, '1');
    this.bienvenida.set(false);
  }

  bloquearImagen(evento: Event): void {
    if (evento.target instanceof HTMLImageElement) evento.preventDefault();
  }
}
