import { Injectable, signal } from '@angular/core';

export type TipoAviso = 'exito' | 'error';

export interface Aviso {
  texto: string;
  tipo: TipoAviso;
}

/** Aviso breve que se queda visible unos segundos aunque la página cambie (por ejemplo, al ir al carrito). */
@Injectable({ providedIn: 'root' })
export class AvisoService {
  private readonly _aviso = signal<Aviso | null>(null);
  private temporizador?: ReturnType<typeof setTimeout>;

  readonly aviso = this._aviso.asReadonly();

  /** Los errores se quedan más tiempo para que dé tiempo a leerlos. */
  mostrar(texto: string, tipo: TipoAviso = 'exito', milisegundos = tipo === 'error' ? 7000 : 3500): void {
    clearTimeout(this.temporizador);
    this._aviso.set({ texto, tipo });
    this.temporizador = setTimeout(() => this._aviso.set(null), milisegundos);
  }
}
