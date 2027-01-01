export type Corte =
  | 'camiseta' | 'polo' | 'camisa' | 'filipina' | 'delantal' | 'mandil' | 'gorra'
  | 'chamarra' | 'chaleco' | 'overol' | 'camisola' | 'bata' | 'pantalon';

/** Las secciones del catálogo, en el orden en que se muestran. Una sección nueva se agrega solo aquí. */
export const SECCIONES = [
  { categoria: 'Polos', titulo: 'Playeras polo', resumen: 'polos' },
  { categoria: 'Camisas', titulo: 'Camisas Oxford', resumen: 'camisas' },
  { categoria: 'Chamarras y chalecos', titulo: 'Chamarras y chalecos', resumen: 'chamarras y chalecos' },
  { categoria: 'Equipo de trabajo', titulo: 'Equipo de trabajo', resumen: 'de trabajo' },
  { categoria: 'Equipo alimenticio', titulo: 'Equipo alimenticio', resumen: 'de cocina' },
  { categoria: 'Gorras', titulo: 'Gorras', resumen: 'gorras' },
] as const;
export type Categoria = (typeof SECCIONES)[number]['categoria'];

/** Nombre del tipo de prenda en la ficha del producto. */
export const TIPO_CORTE: Readonly<Record<Corte, string>> = {
  camiseta: 'Camiseta',
  polo: 'Playera polo',
  camisa: 'Camisa',
  filipina: 'Filipina chef',
  delantal: 'Delantal',
  mandil: 'Mandil completo',
  gorra: 'Gorra',
  chamarra: 'Chamarra',
  chaleco: 'Chaleco',
  overol: 'Overol',
  camisola: 'Camisola',
  bata: 'Bata',
  pantalon: 'Pantalón',
};

export interface ColorProducto {
  nombre: string;
  hex: string;
}

/**
 * Zonas de cada prenda. Su máscara es el mapa public/<carpeta>-mascaras/<clave>.png (polos, alimenticio): el valor de cada píxel es
 * (posición en ZONAS + 1) × 32, sin antialias, así que cada píxel pertenece a una sola zona (bordes nítidos).
 * cuello: cuello y tapeta · cuerpo: frente, costados y bajo la axila · mangas: con dobladillos y puños ·
 * detalles: franjas, rayas o piezas de otro tono · logos: logotipos, etiquetas y botones ·
 * interior: interior del cuello cuando se trata aparte.
 */
export const ZONAS = ['cuello', 'cuerpo', 'mangas', 'detalles', 'logos', 'interior'] as const;
export type Zona = (typeof ZONAS)[number];

/**
 * Color de una capa en cada variante: 'variante' toma el color elegido, 'original' conserva el de la foto,
 * y un objeto { hexVariante: hexCapa } fija un color propio por variante (los hex que falten usan el elegido).
 */
export type ColorPorVariante = 'variante' | 'original' | Readonly<Record<string, string>>;

export interface CapaPrenda {
  zona: Zona;
  colorPorVariante: ColorPorVariante;
  /** true: color liso, sin la luz ni los pliegues de la foto (bordado limpio: contorno y relleno de las letras de Albein). */
  plana?: boolean;
}

export interface Producto {
  slug: string;
  nombre: string;
  corte: Corte;
  categoria: Categoria;
  material: string;
  descripcion: string;
  etiqueta?: string;
  /** Bordados incluidos en el precio; sin valor, 1. */
  bordados?: number;
  palabrasClave: string;
  /** Foto original del catálogo UNI+ 2024 (recorte de la página). */
  foto: string;
  /** PNG sin fondo de la playera; si existe, la tarjeta y el detalle lo usan y el color se aplica sobre él. */
  recorte?: string;
  /** Capas del recorte y su color por variante (solo si hay recorte). Las sombras salen de la luminancia de la foto. */
  capas?: readonly CapaPrenda[];
  /** Colores de fábrica de la prenda (hasta 3, el principal primero): los muestra el botón «Predeterminado». */
  originales?: readonly string[];
  /** Todas son unisex: las de hombre (28 a 48) y las de mujer (XCH a XXXG), como en el catálogo. Vacía en las gorras, que no llevan talla. Ver utils/tallas.ts. */
  tallas: string[];
  colores: ColorProducto[];
}

/** Precio por pieza: de lista, el descuento en % y el final ya con descuento. */
export interface Precio {
  lista: number;
  descuento: number;
  final: number;
}

/** Lo que la API devuelve de cada producto y el catálogo usa: su precio, que vive en la base de datos. */
export interface ProductoApi {
  slug: string;
  precio: number | null;
  descuento: number | null;
}

