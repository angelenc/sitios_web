import { Injectable, computed, effect, signal } from '@angular/core';
import { ItemCarrito } from '../models/pedido.model';

const CLAVE = 'uni-carrito';

function leer(): ItemCarrito[] {
  try {
    const datos: unknown = JSON.parse(localStorage.getItem(CLAVE) ?? '[]');
    return Array.isArray(datos) ? datos.filter((i) => i && typeof i.id === 'string' && Array.isArray(i.lineas)) : [];
  } catch {
    return [];
  }
}

/** Carrito de la sesión del navegador (se conserva al recargar). Cada prenda se pide por separado al levantar el pedido. */
@Injectable({ providedIn: 'root' })
export class CarritoService {
  private readonly _items = signal<ItemCarrito[]>(leer());
  readonly items = this._items.asReadonly();
  /** Prendas distintas en el carrito (lo que muestra la insignia). */
  readonly prendas = computed(() => this._items().length);
  readonly piezas = computed(() => this._items().reduce((n, i) => n + i.cantidad, 0));
  /** Total estimado; nulo si alguna prenda está por cotizar. */
  readonly total = computed(() => {
    const items = this._items();
    return items.every((i) => i.precioUnitario !== null)
      ? items.reduce((s, i) => s + (i.precioUnitario ?? 0) * i.cantidad, 0)
      : null;
  });

  constructor() {
    effect(() => localStorage.setItem(CLAVE, JSON.stringify(this._items())));
  }

  agregar(item: Omit<ItemCarrito, 'id'>): void {
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    this._items.update((lista) => [...lista, { ...item, id }]);
  }

  cambiarTalla(id: string, talla: string): void {
    this._items.update((lista) => lista.map((i) => (i.id === id ? { ...i, talla } : i)));
  }

  quitar(id: string): void {
    this._items.update((lista) => lista.filter((i) => i.id !== id));
  }
}
