/** Capítulos en orden: su índice es el valor entero de `Estado.lugar`. */
export const LUGARES = ['camisa', 'piezas', 'cuello', 'tejido', 'telas', 'bordado', 'completa'] as const;

/** Telas en orden: su índice es `Estado.tela`. */
export const TELAS = ['sarga', 'oxford', 'pique', 'dryfit'] as const;

/** Lo que se puede señalar desde el texto o desde una etiqueta. */
export type Parte =
  | 'cuello' | 'cinta' | 'frente' | 'mangas' | 'espalda'
  | 'urdimbre' | 'trama'
  | 'puntadas' | 'base';

/** Lo que el componente escribe; la escena persigue estos valores con suavidad (salvo `abrir`, `acercar` y `bordado`, que ya llegan suavizados). */
export interface Estado {
  /** Posición en el recorrido, continua: 1.5 es a mitad de camino entre «piezas» y «cuello». */
  lugar: number;
  /** 0 prenda armada, 1 piezas separadas. Solo se nota cerca del capítulo «piezas». */
  abrir: number;
  /** 0 tela a distancia normal, 1 a unos pocos hilos. Solo se nota en «tejido». */
  acercar: number;
  tela: number;
  /** Parte del bordado ya cosida, 0 a 1. */
  bordado: number;
  /** Vuelta que da la prenda con el scroll en el primer capítulo, en radianes: 0 de frente, π de espaldas. En los demás, 2π. */
  vuelta: number;
  /** Giro añadido por la persona, en radianes. */
  giro: number;
  inclinacion: number;
  /** 1 es la vista de cada capítulo. */
  zoom: number;
  /** Dónde está el cursor o el dedo sobre la figura, en fracción del marco; null si no la toca. */
  toque: readonly [number, number] | null;
  resaltar: Parte | null;
  /** true mientras se arrastra. */
  sujeta: boolean;
}

export interface Escena {
  readonly estado: Estado;
  /** Pide dibujar. Sin movimiento pendiente la escena se duerme sola. */
  despertar(): void;
  /** Se enciende al entrar en pantalla y se apaga al salir. */
  activar(si: boolean): void;
  /** Tamaño del marco en px de CSS. */
  medir(ancho: number, alto: number): void;
  /** Dónde está una parte ahora, en fracción del marco (0 a 1); null si no toca en este capítulo. */
  punto(parte: Parte): readonly [number, number] | null;
  destruir(): void;
}
