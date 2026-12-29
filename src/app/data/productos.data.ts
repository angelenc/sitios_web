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

/**
 * Equipo alimenticio (Sección 3 del catálogo, páginas 36 a 39). Mismo esquema que los polos: recorte propio en
 * public/alimenticio-recorte/<clave>.webp y mapa de zonas en public/alimenticio-mascaras/<clave>.png
 * (scripts/recortar_alimenticio.py y scripts/generar_mascaras_alimenticio.py). La tela que se pinta (zona cuerpo) es:
 * toda la filipina Baki, el delantal Premon, la falda negra del mandil Service y el mandil Simter. Se conservan la
 * camisa de lunares del maniquí, el chaleco gris del Service, los vivos, botones y bordados y las franjas.
 * El catálogo no trae tela ni precio de la filipina: solo la mezcla 50/50.
 */
function alimenticia(
  clave: string,
  nombre: string,
  corte: 'filipina' | 'delantal' | 'mandil',
  material: string,
  descripcion: string,
  palabras: string,
  sin: string,
): Producto {
  return {
    slug: `${corte}-${clave}`,
    nombre,
    corte,
    categoria: 'Equipo alimenticio',
    genero: 'Unisex',
    material,
    descripcion,
    palabrasClave: `equipo alimenticio cocina restaurante ${clave} ${palabras}`,
    foto: `/alimenticio/${clave}.jpg`,
    recorte: `/alimenticio-recorte/${clave}.webp`,
    capas: CAPAS_POLO,
    tallas: [...TALLAS_HOMBRE, ...TALLAS_MUJER],
    colores: COLORES.filter((c) => c.nombre !== sin),
  };
}

/**
 * Albein: el hilo de las letras (U negra, B y S marino) se conserva tal cual de la foto (zona «logos»). Su contorno es la
 * zona «interior», que toma un tono claro del color de la gorra (mitad color, mitad blanco), liso: como un bordado
 * universitario, relleno oscuro y filo claro que armoniza con la tela, uniforme con cualquier color. La tela pegada al
 * contorno (zona «detalles») es el color de la gorra liso: ahí la foto tiene filos grises y la sombra del relieve, que se
 * verían como manchas.
 */
function tonoClaro(hex: string): string {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return '#' + c.map((v) => Math.round(v + (255 - v) * 0.55).toString(16).padStart(2, '0')).join('');
}
const CAPAS_ALBEIN: readonly CapaPrenda[] = CAPAS_POLO.map((c) => {
  if (c.zona === 'interior') {
    return { ...c, colorPorVariante: Object.fromEntries(COLORES.map((k) => [k.hex.toLowerCase(), tonoClaro(k.hex)])), plana: true };
  }
  if (c.zona === 'detalles') return { ...c, colorPorVariante: 'variante', plana: true };
  // Puente de hilo en la cintura de la B (ver PUENTE_B en generar_mascaras_gorras.py): el marino medio de la B, liso
  if (c.zona === 'mangas') return { ...c, colorPorVariante: Object.fromEntries(COLORES.map((k) => [k.hex.toLowerCase(), '#333845'])), plana: true };
  return c;
});

/**
 * Gorras (página 77 del catálogo: Moun, Albein y Gerou, las tres en una sola foto). Mismo esquema que las demás prendas:
 * recorte propio en public/gorras-recorte/<clave>.webp y mapa de zonas en public/gorras-mascaras/<clave>.png
 * (scripts/recortar_gorras.py y scripts/generar_mascaras_gorras.py). La tela de toda la gorra (copa y visera) toma el color
 * elegido; el bordado (Albein «UBS», Gerou de la taquería) se conserva. El catálogo no trae tela ni precio de las gorras y
 * repite sus dos tablas de tallas, igual que en el resto de las prendas.
 */
function gorra(
  clave: string,
  nombre: string,
  descripcion: string,
  palabras: string,
  sin = '',
  capas: readonly CapaPrenda[] = CAPAS_POLO,
): Producto {
  return {
    slug: `gorra-${clave}`,
    nombre: `Gorra ${nombre}`,
    corte: 'gorra',
    categoria: 'Gorras',
    genero: 'Unisex',
    material: 'Tela por confirmar',
    descripcion,
    palabrasClave: `gorra gorras accesorio visera ${clave} ${palabras}`,
    foto: `/gorras/${clave}.jpg`,
    recorte: `/gorras-recorte/${clave}.webp`,
    capas,
    tallas: [...TALLAS_HOMBRE, ...TALLAS_MUJER],
    colores: COLORES.filter((c) => c.nombre !== sin),
  };
}

/**
 * Camisas Oxford (Sección 1 del catálogo, páginas 17 a 20). Mismo esquema que los polos: recorte propio en
 * public/camisas-recorte/<clave>.webp y mapa de zonas en public/camisas-mascaras/<clave>.png
 * (scripts/recortar_camisas.py y scripts/generar_mascaras_camisas.py). La tela que se pinta (zona cuerpo) es toda la
 * camisa en Taurus, Elegant y Vermun, y los paneles negros (con cuello y puños) en Imperial. Se conservan el interior
 * azul marino del cuello, el bordado, los botones blancos de Elegant y Vermun y, en Imperial, el canesú blanco y los
 * paneles rojos. Como en las playeras, el catálogo trae las dos tablas de tallas y ningún precio.
 */
function camisa(clave: string, nombre: string, manga: string, sin: readonly string[] = []): Producto {
  return {
    slug: `camisa-${clave}`,
    nombre: `Camisa ${nombre}`,
    corte: 'camisa',
    categoria: 'Camisas',
    genero: 'Unisex',
    material: 'Tela Oxford · 60% poliéster 40% algodón',
    descripcion: `Camisa Oxford de manga ${manga} con 1 bordado incluido. Tallas 28 a 48 y XCH a XXXG.`,
    palabrasClave: `camisa oxford ${clave} manga ${manga} vestir oficina`,
    foto: `/camisas/${clave}.jpg`,
    recorte: `/camisas-recorte/${clave}.webp`,
    capas: CAPAS_POLO,
    tallas: [...TALLAS_HOMBRE, ...TALLAS_MUJER],
    colores: COLORES.filter((c) => !sin.includes(c.nombre)),
  };
}

// Modelos de las páginas 2 a 16 (Camisas y playeras) y 69 y 70 (Prendas escolares) del catálogo.
// Género según el corte de cada foto del catálogo: Activ, Mariner y Uros son entalladas (de mujer).
/** Colores de fábrica que se ven en cada recorte (a ojo, sin sombras ni bordados pequeños): el botón Predeterminado los muestra. */
const ORIGINALES: Readonly<Record<string, readonly string[]>> = {
  'polo-trimen': ['#d20a1f', '#e8e6ee', '#187553'],
  'polo-versa': ['#0139a5'],
  'polo-clintec': ['#123782', '#2aa8d8'],
  'polo-subem': ['#2b2b2b', '#c4161f'],
  'polo-activ': ['#1b1f33'],
  'polo-just': ['#f4d58e', '#bb9885'],
  'polo-mariner': ['#0b0d0e', '#efecea'],
  'polo-uros': ['#161923', '#072064'],
  'polo-olimpia': ['#21263c'],
  'polo-comand': ['#171817', '#ebe8ec', '#bfb8b5'],
  'polo-dualp': ['#e1dedc', '#181c23'],
  'polo-rectum': ['#151521'],
  'polo-jobs': ['#aeacae'],
  'polo-storm': ['#bdbbc0'],
  'polo-ardey': ['#cc091b'],
  'polo-payis': ['#e8e4e5', '#2e8b3e', '#f08a24'],
  'polo-stuk': ['#e8e6e8', '#09102a'],
  'camisa-taurus': ['#e6e3de'],
  'camisa-elegant': ['#fa6169'],
  'camisa-imperial': ['#1f1d21', '#e1dada', '#c8202a'],
  'camisa-vermun': ['#949ab9'],
  'filipina-baki': ['#0a0a0b'],
  'delantal-premon': ['#ece8e6', '#bf252b'],
  'mandil-service': ['#e6e1de', '#908682', '#090809'],
  'mandil-simter': ['#0a0a0c', '#dbd5d9'],
  'gorra-moun': ['#1b2236'],
  'gorra-albein': ['#e6e3e0'],
  'gorra-gerou': ['#0a0a0b'],
};

const PRENDAS: Producto[] = [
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
  camisa('taurus', 'Taurus', 'larga'),
  camisa('elegant', 'Elegant', 'larga'),
  camisa('imperial', 'Imperial', 'corta', ['Negro']),
  camisa('vermun', 'Vermun', 'larga'),
  alimenticia('baki', 'Filipina Chef Baki', 'filipina', '50% poliéster 50% algodón',
    'Filipina chef con botonadura doble, manga larga y 3/4, y 1 bordado incluido. Tallas 28 a 48 y XCH a XXXG.',
    'filipina chef cocinero', 'Negro'),
  alimenticia('premon', 'Delantal Premon', 'delantal', 'Tela Gabardina · 50% poliéster 50% algodón',
    'Delantal corto de gabardina con bolsillos y 1 bordado incluido. Tallas 28 a 48 y XCH a XXXG.',
    'delantal gabardina mesero', 'Rojo'),
  alimenticia('service', 'Mandil Completo Service', 'mandil', 'Tela Pique · 50% poliéster 50% algodón',
    'Mandil completo con chaleco y falda, en tela piqué con 1 bordado incluido. Tallas 28 a 48 y XCH a XXXG.',
    'mandil completo chaleco pique mesero', 'Negro'),
  alimenticia('simter', 'Mandil Completo Simter', 'mandil', 'Tela Pique · 50% poliéster 50% algodón',
    'Mandil completo con peto y bolsillo, en tela piqué con 1 bordado incluido. Tallas 28 a 48 y XCH a XXXG.',
    'mandil completo peto pique mesero', 'Negro'),
  gorra('moun', 'Moun', 'Gorra de visera curva en azul marino, sin bordado. Cotiza en el color que necesites.', 'azul marino liso'),
  gorra('albein', 'Albein', 'Gorra de visera curva en blanco con bordado «UBS» en relieve. Cotiza en el color que necesites.', 'blanca bordado ubs', '', CAPAS_ALBEIN),
  gorra('gerou', 'Gerou', 'Gorra de visera curva en negro con bordado de colores. Cotiza en el color que necesites.', 'negra bordado', 'Negro'),
];

export const PRODUCTOS: Producto[] = PRENDAS.map((p) => ({ ...p, originales: ORIGINALES[p.slug] }));
