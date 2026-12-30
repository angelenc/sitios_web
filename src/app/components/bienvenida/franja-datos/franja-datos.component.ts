import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Apartado } from '../ventana-categoria/apartados';

/** Lienzo del hilo: 800 unidades a lo largo (se estiran) y 46 px a lo ancho. Los botones caen en 100, 300, 500 y 700. */
const LARGO = 800;
const centro = (s: number) => 23 - 7 * Math.cos((Math.PI * (s - 100)) / 200);
/** Las hebras secundarias se separan y se juntan con el hilo principal, cada una a su ritmo. */
const HEBRAS = [
  (s: number) => centro(s) + 11 * Math.sin((Math.PI * (s - 100)) / 130),
  (s: number) => centro(s) - 10 * Math.sin((Math.PI * (s - 40)) / 175),
];

function camino(y: (s: number) => number, vertical: boolean): string {
  let d = '';
  for (let s = 0; s <= LARGO; s += 5) {
    const t = y(s).toFixed(2);
    d += `${d ? 'L' : 'M'}${vertical ? `${t} ${s}` : `${s} ${t}`}`;
  }
  return d;
}

const TRAZOS = [false, true].map((vertical) => ({
  clase: vertical ? 'de-pie' : 'tendido',
  caja: vertical ? `0 0 46 ${LARGO}` : `0 0 ${LARGO} 46`,
  principal: camino(centro, vertical),
  hebras: HEBRAS.map((h) => camino(h, vertical)),
}));

/**
 * «Costura viva»: un hilo ondulado (de pie en el celular) con un botón de camisa cosido por dato.
 * Un destello recorre el hilo y enciende cada botón al pasar; solo se animan transform y opacity.
 */
@Component({
  selector: 'app-franja-datos',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './franja-datos.component.html',
  styleUrl: './franja-datos.component.scss',
})
export class FranjaDatosComponent {
  readonly modelos = input.required<number>();
  readonly abrir = output<{ categoria: Apartado; boton: HTMLButtonElement }>();
  protected readonly trazos = TRAZOS;
  protected readonly datos = computed(() => [
    { categoria: 'modelos' as const, titulo: `${this.modelos()} modelos`, nota: 'polos, camisas, gorras y cocina' },
    { categoria: 'telas' as const, titulo: 'Piqué y dry fit', nota: 'tela y colores a tu gusto' },
    { categoria: 'tallas' as const, titulo: 'Tallas 28 a 48', nota: 'hombre; XCH a XXXG en mujer' },
    { categoria: 'bordado' as const, titulo: 'Bordado incluido', nota: 'cotización directa a tu correo' },
  ]);
}
