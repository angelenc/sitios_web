import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PRODUCTOS } from '../data/productos.data';
import { Precio, Producto, ProductoApi } from '../models/producto.model';
import { API } from '../utils/api';

/**
 * Catálogo: la presentación de cada prenda (fotos, capas de color, tallas) viene de `productos.data.ts` y los precios
 * de la API (`GET /productos`), que los guarda en la base de datos.
 */
@Injectable({ providedIn: 'root' })
export class CatalogoService {
  private readonly http = inject(HttpClient);
  private readonly _precios = signal<ReadonlyMap<string, Precio>>(new Map());

  readonly productos: readonly Producto[] = PRODUCTOS;

  constructor() {
    void this.cargarPrecios();
  }

  porSlug(slug: string): Producto | undefined {
    return this.productos.find((p) => p.slug === slug);
  }

  /** Precio de una prenda; nulo si aún no llega de la API, no hay conexión o la prenda está por cotizar. */
  precioDe(slug: string): Precio | null {
    return this._precios().get(slug) ?? null;
  }

  private async cargarPrecios(): Promise<void> {
    try {
      const lista = await firstValueFrom(this.http.get<ProductoApi[]>(`${API}/productos`));
      // Solo para mostrar: el servidor vuelve a calcular el precio al guardar el pedido.
      const precios = lista
        .filter((p): p is ProductoApi & { precio: number } => p.precio != null)
        .map((p): [string, Precio] => {
          const descuento = p.descuento ?? 0;
          return [p.slug, { lista: p.precio, descuento, final: Math.round(p.precio * (100 - descuento)) / 100 }];
        });
      this._precios.set(new Map(precios));
    } catch {
      // Sin conexión: todas las prendas se muestran «por cotizar»
    }
  }
}
