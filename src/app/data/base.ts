import { CapaPrenda, ColorProducto, Corte, Producto } from '../models/producto.model';

// Colores que se ven en el catálogo UNI+ 2024. El catálogo indica 9 colores más sin nombrar.
export const COLORES: ColorProducto[] = [
  { nombre: 'Azul', hex: '#1D4ED8' },
  { nombre: 'Naranja', hex: '#F0A030' },
  { nombre: 'Amarillo', hex: '#F4E63C' },
  { nombre: 'Verde', hex: '#3CC93C' },
  { nombre: 'Rojo', hex: '#E0201E' },
  { nombre: 'Negro', hex: '#151515' },
];

// Hombre: 28 a 48. Mujer: XCH a XXXG (tallas intermedias supuestas, revisar con el catálogo físico).
export const TALLAS = ['28', '30', '32', '34', '36', '38', '40', '42', '44', '46', '48', 'XCH', 'CH', 'M', 'G', 'XG', 'XXG', 'XXXG'];

/**
 * Playeras con recorte propio (public/polos-recorte/*.webp; el PNG es la fuente del generador de mapas).
 * Esquema común a las 17: el mapa public/polos-mascaras/<clave>.png reparte la prenda en zonas (ver ZONAS) y
 * CAPAS_POLO dice el color de cada zona por variante. Cuello (con tapeta), cuerpo y mangas del color base
 * toman el color elegido; franjas, cuellos o mangas de otro tono, logos y botones conservan el suyo.
 * Qué píxel va en qué zona lo decide scripts/generar_mascaras.py. El resto usa la foto del catálogo.
 */
export const CAPAS_POLO: readonly CapaPrenda[] = [
  { zona: 'cuello', colorPorVariante: 'variante' },
  { zona: 'cuerpo', colorPorVariante: 'variante' },
  { zona: 'mangas', colorPorVariante: 'variante' },
  { zona: 'detalles', colorPorVariante: 'original' },
  { zona: 'logos', colorPorVariante: 'original' },
  { zona: 'interior', colorPorVariante: 'variante' },
];

/** Lo que cambia de una prenda a otra en las secciones de chamarras y equipo de trabajo. */
interface DatosPrenda {
  /** Nombre de sus archivos en public/<carpeta>, <carpeta>-recorte y <carpeta>-mascaras; con el corte forma el slug. */
  clave: string;
  nombre: string;
  corte: Corte;
  material: string;
  descripcion: string;
  /** Palabras extra para el buscador. */
  palabras: string;
  /** Colores de fábrica a la vista, el principal primero (hasta 3). */
  originales: readonly string[];
  /** Colores que no se ofrecen: el de fábrica, que ya se ve con «Predeterminado». */
  sin?: readonly string[];
}

/** Arma las prendas de una sección. Mismo esquema que los polos: recorte propio y mapa de zonas. */
export const seccion = (categoria: Producto['categoria'], carpeta: string, prendas: readonly DatosPrenda[]): Producto[] =>
  prendas.map(({ clave, palabras, sin = [], ...p }) => ({
    ...p,
    slug: `${p.corte}-${clave}`,
    categoria,
    palabrasClave: `${p.corte} ${clave} ${palabras}`,
    foto: `/${carpeta}/${clave}.jpg`,
    recorte: `/${carpeta}-recorte/${clave}.webp`,
    capas: CAPAS_POLO,
    tallas: TALLAS,
    colores: COLORES.filter((c) => !sin.includes(c.nombre)),
  }));
