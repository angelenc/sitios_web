import { Signal, computed, signal } from '@angular/core';
import { LineaCotizacion } from '../models/pedido.model';
import { COLOR_ORIGINAL } from './colores';

/**
 * Reparto de las piezas de un pedido entre colores ("10 naranjas de 32"). El total lo fija quien lo usa; aquí vive
 * cuántas piezas lleva cada color y qué falta por asignar. `Original` es la bolsa de piezas sin repartir.
 */
export class Reparto {
  readonly piezas = signal<Readonly<Record<string, number>>>({ [COLOR_ORIGINAL]: 1 });
  readonly asignadas = computed(() => Object.values(this.piezas()).reduce((a, b) => a + b, 0));
  readonly faltan = computed(() => this.total() - this.asignadas());
  /** Una línea por color con al menos una pieza. */
  readonly lineas = computed<LineaCotizacion[]>(() =>
    this.conPiezas().map((color) => ({ color, cantidad: this.piezas()[color] })),
  );

  constructor(private readonly total: Signal<number>) {}

  piezasDe(color: string): number {
    return this.piezas()[color] ?? 0;
  }

  reiniciar(): void {
    this.piezas.set({ [COLOR_ORIGINAL]: 1 });
  }

  /** Con un solo color repartido, todas las piezas siguen a `color` (el que se está viendo). */
  seguir(color: string): void {
    this.piezas.update((r) => (this.conPiezas(r).length <= 1 ? { [color]: this.total() } : r));
  }

  /**
   * Al cambiar el total: con un solo color, ese color se lleva todas las piezas; con varios, si el total baja se
   * quitan piezas desde el último color y si sube quedan por asignar.
   */
  ajustar(colorPorDefecto: string): void {
    const r = { ...this.piezas() };
    const con = this.conPiezas(r);
    if (con.length <= 1) {
      this.piezas.set({ [con[0] ?? colorPorDefecto]: this.total() });
      return;
    }
    let exceso = this.asignadas() - this.total();
    for (const color of [...con].reverse()) {
      if (exceso <= 0) break;
      const quita = Math.min(r[color], exceso);
      r[color] -= quita;
      exceso -= quita;
    }
    this.piezas.set(r);
  }

  puedeAgregar(color: string): boolean {
    return this.faltan() > 0 || this.donante(color) !== undefined;
  }

  /**
   * Suma o quita una pieza de un color. Si ya están todas asignadas, la pieza nueva se pasa desde `donante`
   * (repartir 32 es subir "naranjas" y bajar el original); nunca se pasa del total.
   */
  mover(color: string, delta: number): void {
    if (delta < 0) {
      if (this.piezasDe(color) > 0) this.piezas.update((r) => ({ ...r, [color]: r[color] - 1 }));
      return;
    }
    if (this.faltan() > 0) {
      this.piezas.update((r) => ({ ...r, [color]: (r[color] ?? 0) + 1 }));
      return;
    }
    const de = this.donante(color);
    if (de) this.piezas.update((r) => ({ ...r, [de]: r[de] - 1, [color]: (r[color] ?? 0) + 1 }));
  }

  private conPiezas(r: Readonly<Record<string, number>> = this.piezas()): string[] {
    return Object.keys(r).filter((k) => r[k] > 0);
  }

  /** De dónde sale una pieza cuando ya están todas asignadas: del original y, si no tiene, del color con más piezas. */
  private donante(color: string): string | undefined {
    if (color !== COLOR_ORIGINAL && this.piezasDe(COLOR_ORIGINAL) > 0) return COLOR_ORIGINAL;
    return this.conPiezas()
      .filter((k) => k !== color)
      .sort((a, b) => this.piezas()[b] - this.piezas()[a])[0];
  }
}
