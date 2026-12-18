import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AvisoComponent } from './components/aviso/aviso.component';
import { BienvenidaComponent } from './components/bienvenida/bienvenida.component';
import { CarritoService } from './services/carrito.service';

/** Si esta clave existe en sessionStorage la bienvenida se omite (la usan las pruebas). La página nunca la escribe. */
const OMITIR_BIENVENIDA = 'uni-bienvenida';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, BienvenidaComponent, AvisoComponent],
  templateUrl: './app.html',
  styleUrl: './app.scss',
  host: {
    /* Impide arrastrar la foto a otra pestaña o programa y el menú "Guardar imagen" */
    '(dragstart)': 'bloquearImagen($event)',
    '(contextmenu)': 'bloquearImagen($event)',
  },
})
export class App {
  protected readonly carrito = inject(CarritoService);
  /** Verdadero mientras las cortinas suben: el catálogo se asienta a la vez. */
  readonly entrando = signal(false);
  /** La bienvenida sale en cada carga de la página (también al refrescar) y al pulsar el logo. */
  readonly bienvenida = signal(!sessionStorage.getItem(OMITIR_BIENVENIDA));

  cerrarBienvenida(): void {
    this.bienvenida.set(false);
  }

  /** Vuelve al panel de bienvenida (el logo también lleva a la portada). */
  mostrarBienvenida(): void {
    this.entrando.set(false);
    this.bienvenida.set(true);
  }

  bloquearImagen(evento: Event): void {
    if (evento.target instanceof HTMLImageElement) evento.preventDefault();
  }
}
