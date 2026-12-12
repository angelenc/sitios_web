import { Injectable } from '@angular/core';
import { PRODUCTOS } from '../data/productos.data';
import { Producto } from '../models/producto.model';
import { normalizar } from '../utils/texto';

@Injectable({ providedIn: 'root' })
export class CatalogoService {
  readonly productos: readonly Producto[] = PRODUCTOS;

  porSlug(slug: string): Producto | undefined {
    return this.productos.find((p) => p.slug === slug);
  }

  /** Cada palabra debe aparecer en algún campo del producto ("camisa polo" -> Polo Piqué). */
  buscar(texto: string, categoria: string): Producto[] {
    const terminos = normalizar(texto).split(/\s+/).filter(Boolean);
    return this.productos.filter((p) => {
      // El filtro acepta género (Hombre / Mujer) o categoría
      if (categoria !== 'Todas' && p.categoria !== categoria && p.genero !== categoria) return false;
      const indice = normalizar(`${p.nombre} ${p.categoria} ${p.material} ${p.palabrasClave}`);
      return terminos.every((t) => indice.includes(t));
    });
  }
}
