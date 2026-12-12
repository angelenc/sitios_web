import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  host: {
    /* Impide arrastrar la foto a otra pestaña o programa y el menú "Guardar imagen" */
    '(dragstart)': 'bloquearImagen($event)',
    '(contextmenu)': 'bloquearImagen($event)',
  },
})
export class App {
  bloquearImagen(evento: Event): void {
    if (evento.target instanceof HTMLImageElement) evento.preventDefault();
  }
}
