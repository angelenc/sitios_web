import { CapaPrenda, ColorProducto, Genero, Producto } from '../models/producto.model';

// Colores que se ven en el catálogo UNI+ 2024. El catálogo indica 9 colores más sin nombrar.
const COLORES: ColorProducto[] = [
  { nombre: 'Azul', hex: '#1D4ED8' },
  { nombre: 'Naranja', hex: '#F0A030' },
  { nombre: 'Amarillo', hex: '#F4E63C' },
  { nombre: 'Verde', hex: '#3CC93C' },
  { nombre: 'Rojo', hex: '#E0201E' },
  { nombre: 'Negro', hex: '#151515' },
];

// Hombre: 28 a 48. Mujer: XCH a XXXG (tallas intermedias supuestas, revisar con el catálogo físico).
const TALLAS_HOMBRE = ['28', '30', '32', '34', '36', '38', '40', '42', '44', '46', '48'];
const TALLAS_MUJER = ['XCH', 'CH', 'M', 'G', 'XG', 'XXG', 'XXXG'];

type Tela = 'Dry fit' | 'Pique';

/**
 * Playeras con recorte propio (public/polos-recorte/*.webp; el PNG es la fuente del generador de mapas).
 * Esquema común a las 17: el mapa public/polos-mascaras/<clave>.png reparte la prenda en zonas (ver ZONAS) y
 * CAPAS_POLO dice el color de cada zona por variante. Cuello (con tapeta), cuerpo y mangas del color base
 * toman el color elegido; franjas, cuellos o mangas de otro tono, logos y botones conservan el suyo.
 * Qué píxel va en qué zona lo decide scripts/generar_mascaras.py. El resto usa la foto del catálogo.
 */
const CAPAS_POLO: readonly CapaPrenda[] = [
  { zona: 'cuello', colorPorVariante: 'variante' },
  { zona: 'cuerpo', colorPorVariante: 'variante' },
  { zona: 'mangas', colorPorVariante: 'variante' },
  { zona: 'detalles', colorPorVariante: 'original' },
  { zona: 'logos', colorPorVariante: 'original' },
  { zona: 'interior', colorPorVariante: 'variante' },
];

/** Excepciones pedidas por el cliente: Just conserva cuello y tapeta; Olimpia, el interior del cuello. */
const CAPAS_PROPIAS: Partial<Record<string, Partial<Record<CapaPrenda['zona'], CapaPrenda['colorPorVariante']>>>> = {
  just: { cuello: 'original' },
  olimpia: { interior: 'original' },
};

function capasDe(clave: string): readonly CapaPrenda[] {
  const propias = CAPAS_PROPIAS[clave];
  return propias ? CAPAS_POLO.map((c) => ({ ...c, colorPorVariante: propias[c.zona] ?? c.colorPorVariante })) : CAPAS_POLO;
}

const RECORTES = [
  'trimen', 'versa', 'clintec', 'subem', 'activ', 'just', 'mariner', 'uros',
  'olimpia', 'comand', 'dualp', 'rectum', 'jobs', 'storm', 'ardey', 'payis', 'stuk',
];

/**
 * `sin`: colores que no se ofrecen como variante. El color de fábrica de la camisa ya se ve con «Predeterminado»
 * (Trimen y Ardey son rojas, Versa y Clintec azules, las oscuras negras), y Payis y Stuk no tienen negro en el
 * catálogo (páginas 69 y 70).
 */
function playera(nombre: string, tela: Tela, genero: Genero, sin: readonly string[] = []): Producto {
  const clave = nombre.toLowerCase();
  const tallas = genero === 'Hombre' ? TALLAS_HOMBRE : TALLAS_MUJER;
  const rango = genero === 'Hombre' ? '28 a 48' : 'XCH a XXXG';
  return {
    slug: `polo-${clave}`,
    nombre: `Playera Polo ${nombre}`,
    corte: 'polo',
    categoria: 'Polos',
    genero,
    material: `Tela ${tela} · 50% poliéster 50% algodón`,
    descripcion: `Playera polo de ${genero.toLowerCase()} en tela ${tela.toLowerCase()} con 1 bordado incluido. Tallas ${rango}.`,
    etiqueta: tela === 'Dry fit' ? 'Dry fit' : undefined,
    palabrasClave: `camisa polo playera ${clave} ${tela.toLowerCase()} ${genero === 'Hombre' ? 'hombre caballero' : 'mujer dama'}`,
    foto: `/polos/${clave}.jpg`,
    recorte: RECORTES.includes(clave) ? `/polos-recorte/${clave}.webp` : undefined,
    capas: RECORTES.includes(clave) ? capasDe(clave) : undefined,
    tallas,
    colores: COLORES.filter((c) => !sin.includes(c.nombre)),
  };
}

// Modelos de las páginas 2 a 16 (Camisas y playeras) y 69 y 70 (Prendas escolares) del catálogo.
// Género según el corte de cada foto del catálogo: Activ, Mariner y Uros son entalladas (de mujer).
export const PRODUCTOS: Producto[] = [
  playera('Trimen', 'Dry fit', 'Hombre', ['Rojo']),
  playera('Versa', 'Dry fit', 'Hombre', ['Azul']),
  playera('Clintec', 'Pique', 'Hombre', ['Azul']),
  playera('Subem', 'Pique', 'Hombre', ['Negro']),
  playera('Activ', 'Pique', 'Mujer', ['Negro']),
  playera('Just', 'Pique', 'Hombre'),
  playera('Mariner', 'Pique', 'Mujer', ['Negro']),
  playera('Uros', 'Pique', 'Mujer', ['Negro']),
  playera('Olimpia', 'Pique', 'Hombre', ['Negro']),
  playera('Comand', 'Pique', 'Hombre', ['Negro']),
  playera('Dualp', 'Pique', 'Hombre'),
  playera('Rectum', 'Pique', 'Hombre', ['Negro']),
  playera('Jobs', 'Pique', 'Hombre'),
  playera('Storm', 'Pique', 'Hombre'),
  playera('Ardey', 'Pique', 'Hombre', ['Rojo']),
  playera('Payis', 'Pique', 'Hombre', ['Negro']),
  playera('Stuk', 'Pique', 'Hombre', ['Negro']),
];
