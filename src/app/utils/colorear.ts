import { CapaPrenda, ZONAS } from '../models/producto.model';
import { LogosMedidos, medirLogos, pintarLogos } from './logos';
import { conservarEnP3, usaP3 } from './p3';

/**
 * Vista previa de variantes de color sobre el recorte real de la playera, pintada por capas.
 *
 * Cada recorte tiene un mapa de zonas (public/<carpeta>-mascaras/<clave>.png): cuello con tapeta, cuerpo, mangas,
 * detalles de otro tono y logos/botones, un valor por píxel y sin antialias. Cada capa toma su color según la
 * variante. En una capa pintada NO se mezcla nada de la foto: el píxel se reemplaza por color × luz, donde la
 * luz sale solo de la luminancia de la foto. Así no queda rastro del tono original ni del color anterior.
 *
 * La luz depende solo de la foto: se calcula una vez por camisa y cada color es una sola pasada barata,
 * así se pueden precargar todas las variantes sin bloquear la página.
 */

/** Radio (px del recorte) de la luz local: escala de los pliegues. */
const RADIO_PLIEGUE = 18;
/** Radio (px) del borde de un logo que se vuelve a mezclar con el color nuevo. */
const RADIO_BORDE_LOGO = 2;
/** Cuánto se traslada la sombra de la foto al color nuevo (1 = misma intensidad). */
const INTENSIDAD_PLIEGUE = 0.9;
/** Radio (px) de la transición entre una zona lisa y la tela con la luz de la foto. */
const RADIO_TRANSICION = 6;
/** Cuánto de la luz amplia de la foto (volumen del cuerpo, no los pliegues) pasa al color nuevo. */
const VOLUMEN = 0.15;
/**
 * Un color vivo casi no se puede aclarar (el amarillo ya llega a 255): lo que pasa del tope se va un poco hacia blanco,
 * como el brillo real de la tela. Recortarlo dejaba liso el lado iluminado y con pliegues el otro: la prenda se veía
 * partida en dos.
 */
const BRILLO = 0.6;
/** Lo más que se acerca a blanco: más arriba, el rojo se veía rosado. */
const TOPE_BRILLO = 0.18;
/** Lo más que se aclara un color, si no topa antes con 255. */
const TOPE_LUZ = 1.3;
/** Tope de la luz de referencia de los pliegues (ver pintarPixeles). */
const LUZ_PLIEGUE = 0.35;
/** Paso entre zonas en el mapa (valor del píxel = número de zona × PASO_ZONA). */
const PASO_ZONA = 32;
/** Radio (px) de la textura fina: grumos del tejido (hasta ~9 px), más chicos que un pliegue. */
const RADIO_TEXTURA = 4;
/**
 * Tope de la textura fina (desviación típica de la luz a esa escala, en el interior de la tela). El piqué de casi
 * todas las camisas queda entre 0.004 y 0.012; el jaspeado de Jobs llega a 0.023 y en otro color sus grumos claros
 * y oscuros se ven como manchas. Solo se atenúa el exceso; los pliegues no se tocan.
 */
const TOPE_TEXTURA = 0.012;
/**
 * Una pieza de otro color dentro de la tela (mangas de Subem y Payis: más de 12 000 px y matiz a ≥ 0.44 del cuerpo)
 * se ilumina aparte. Las sombras de los pliegues forman regiones menores o de matiz más cercano (≤ 0.33).
 */
const AREA_PIEZA = 8000;
const DISTANCIA_PIEZA = 0.4;

export interface Luz {
  ancho: number;
  alto: number;
  /** Píxeles originales del recorte (RGBA). */
  foto: Uint8ClampedArray;
  /** Zona de cada píxel: 0 fuera, 1..6 = ZONAS[zona - 1], 7 maniquí. */
  zona: Uint8Array;
  /** Luminancia relativa de cada píxel frente a la media local de su capa (≈ pliegues). */
  delta: Float32Array;
  /** Luz media local de la foto en cada píxel (la referencia de `delta`). */
  media: Float32Array;
  /** Volumen amplio de la prenda (factor de luz, mediana 1): costados y bajo el pecho más oscuros. */
  volumen: Float32Array;
  /**
   * Volumen de la tela del cuerpo (zona 2) extendido por debajo de lo que no es cuerpo: la luz que tendría la tela ahí sin
   * los filos ni la sombra de un bordado. Lo usan las capas planas, para que su color siga la luz de la prenda alrededor.
   */
  volumenTela: Float32Array;
  /** 0..1: cercanía a la zona 4 (desenfocada). Si esa zona es plana, la tela de alrededor pasa de a poco a lisa (sin halo). */
  cercaDetalles: Float32Array;
  /** Píxeles del contorno de botones y piezas conservadas: mezcla de pieza y fondo que se rehace con el color nuevo. */
  bordeLogo: BordeLogo;
  /** Logos separados en tinta y tela de la foto (ver logos.ts). */
  logos: LogosMedidos;
  /** Relieve de los botones: borde del botón y sombra de contacto sobre la tela que lo rodea (factor de brillo). */
  relieveBotones: { idx: Uint32Array; factor: Float32Array };
  /**
   * Botones del mismo color que la tela (blanco sobre tapeta blanca, rojo sobre rojo): se tiñen con el color nuevo de
   * la tela vecina conservando su luz relativa (agujeros, borde, brillo). Los de contraste (metal, blanco sobre azul)
   * no están aquí y quedan como en la foto.
   */
  /** `luz`: pares [luz del píxel, luz mediana de la tela alrededor del botón]. */
  botonesTenidos: { idx: Uint32Array; luz: Float32Array; vecina: Uint8Array };
}

/** Distancia RGB máxima entre la mediana del botón y la de la tela que lo rodea para considerarlo «a juego». */
const BOTON_A_JUEGO = 50;

/**
 * Los botones son del mismo tono que la tela (blanco sobre blanco) y en la foto casi no se distinguen. Al pintar la
 * tela de otro color quedaban como discos planos que parecen dibujados. Se les devuelve volumen: un borde apenas más
 * oscuro y una sombra suave de contacto sobre la tela alrededor, más marcada hacia abajo (luz desde arriba).
 */
function medirRelieveBotones(
  zona: Uint8Array,
  foto: Uint8ClampedArray,
  ancho: number,
  alto: number,
): Pick<Luz, 'relieveBotones' | 'botonesTenidos'> & { esBoton: Uint8Array } {
  const n = ancho * alto;
  const LOGO = 5;
  const factor = new Float32Array(n).fill(1);
  const tenIdx: number[] = [];
  const tenLuz: number[] = [];
  const tenVecina: number[] = [];
  const esBoton = new Uint8Array(n);
  const lumDe = (i: number) => luminancia(foto[i * 4] / 255, foto[i * 4 + 1] / 255, foto[i * 4 + 2] / 255);
  const visto = new Uint8Array(n);
  const pila = new Int32Array(n);
  const pixeles: number[] = [];
  for (let s = 0; s < n; s++) {
    if (zona[s] !== LOGO || visto[s]) continue;
    pixeles.length = 0;
    let tope = 0;
    pila[tope++] = s;
    visto[s] = 1;
    let x0 = ancho, x1 = 0, y0 = alto, y1 = 0, sx = 0, sy = 0;
    while (tope) {
      const i = pila[--tope];
      pixeles.push(i);
      const x = i % ancho;
      const y = (i - x) / ancho;
      sx += x; sy += y;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= ancho || yy >= alto) continue;
          const j = yy * ancho + xx;
          if (zona[j] === LOGO && !visto[j]) {
            visto[j] = 1;
            pila[tope++] = j;
          }
        }
      }
    }
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;
    const area = pixeles.length;
    // Solo botones: discos de 9 a 32 px de diámetro (un círculo llena ~78 % de su caja, uno pixelado de 6-7 px de radio
    // ~66 %; las letras y emblemas, no)
    if (w < 9 || w > 32 || Math.max(w, h) > 1.25 * Math.min(w, h)) continue;
    const llenado = area / (w * h);
    if (llenado < 0.6 || llenado > 0.88) continue;
    // Un botón está aislado; un disco con otros trazos de logo a 4 px es una letra («o» de Kortec)
    const propio = new Set(pixeles);
    let vecinoLogo = false;
    for (let y = Math.max(0, y0 - 4); y <= Math.min(alto - 1, y1 + 4) && !vecinoLogo; y++) {
      for (let x = Math.max(0, x0 - 4); x <= Math.min(ancho - 1, x1 + 4); x++) {
        const i = y * ancho + x;
        if (zona[i] === LOGO && !propio.has(i)) {
          vecinoLogo = true;
          break;
        }
      }
    }
    if (vecinoLogo) continue;
    for (const i of pixeles) esBoton[i] = 1;
    const cx = sx / area;
    const cy = sy / area;
    const r = Math.sqrt(area / Math.PI);
    /* ¿Botón a juego con la tela? Mediana del botón contra la del anillo de tela que lo rodea */
    const anillo: number[][] = [[], [], [], []];
    const zonas = new Map<number, number>();
    for (let y = Math.floor(cy - r - 5); y <= cy + r + 5; y++) {
      for (let x = Math.floor(cx - r - 5); x <= cx + r + 5; x++) {
        if (x < 0 || y < 0 || x >= ancho || y >= alto) continue;
        const i = y * ancho + x;
        const z = zona[i];
        const d = Math.hypot(x - cx, y - cy);
        if (d <= r + 1.5 || d > r + 4.5 || !((z >= 1 && z <= 3) || z === 6)) continue;
        for (let c = 0; c < 3; c++) anillo[c].push(foto[i * 4 + c]);
        anillo[3].push(lumDe(i));
        zonas.set(z, (zonas.get(z) ?? 0) + 1);
      }
    }
    if (anillo[0].length >= 12) {
      const tela = anillo.map(mediana);
      const boton = [0, 1, 2].map((c) => mediana(pixeles.map((i) => foto[i * 4 + c])));
      if (Math.hypot(boton[0] - tela[0], boton[1] - tela[1], boton[2] - tela[2]) < BOTON_A_JUEGO) {
        const vecina = [...zonas].sort((a, b) => b[1] - a[1])[0][0];
        for (const i of pixeles) {
          tenIdx.push(i);
          tenLuz.push(lumDe(i), tela[3]);
          tenVecina.push(vecina);
        }
        // La foto ya trae el borde y la sombra de este botón (tela vecina): un relieve extra dibujaba un aro negro
        continue;
      }
    }
    for (let y = y0 - 4; y <= y1 + 4; y++) {
      for (let x = x0 - 4; x <= x1 + 4; x++) {
        if (x < 0 || y < 0 || x >= ancho || y >= alto) continue;
        const i = y * ancho + x;
        const d = Math.hypot(x - cx, y - cy);
        if (zona[i] === LOGO) {
          if (d > r - 1.4) factor[i] = Math.min(factor[i], 0.86); // borde del botón
        } else if (zona[i] !== 0 && d > r && d <= r + 3.5) {
          const caida = 1 - (d - r) / 3.5;
          const abajo = y > cy ? 1 : 0.5;
          factor[i] = Math.min(factor[i], 1 - 0.3 * caida * abajo);
        }
      }
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < n; i++) if (factor[i] < 1) idx.push(i);
  return {
    relieveBotones: { idx: Uint32Array.from(idx), factor: Float32Array.from(idx, (i) => factor[i]) },
    botonesTenidos: { idx: Uint32Array.from(tenIdx), luz: Float32Array.from(tenLuz), vecina: Uint8Array.from(tenVecina) },
    esBoton,
  };
}

interface BordeLogo {
  idx: Uint32Array;
  /** Proporción de letra en el píxel (0 = fondo, 1 = letra). */
  alfa: Float32Array;
  /** Color de la letra junto a cada píxel (RGB). */
  letra: Uint8Array;
  /** Zona de tela vecina: el filo se mezcla con el color de esa zona (si en la variante no se pinta, no se toca). */
  vecina: Uint8Array;
}

/**
 * El contorno de un logo o de una pieza conservada (cuello, puño, franja) en la foto mezcla la pieza con la tela
 * original (antialias y sombra). Si se deja igual, el color anterior aparece como un filo alrededor. Para cada píxel del logo pegado a la tela
 * pintada se estima qué parte es letra (proyectando su color entre la tela original y la letra más pura
 * de su vecindad) y al pintar se vuelve a mezclar esa letra con el color nuevo.
 */
function medirBordeLogo(
  foto: Uint8ClampedArray,
  zona: Uint8Array,
  esBoton: Uint8Array,
  ancho: number,
  alto: number,
): BordeLogo {
  const n = ancho * alto;
  const muestras: [number[], number[], number[]] = [[], [], []];
  for (let i = 0; i < n; i += 5) {
    if (zona[i] < 1 || zona[i] > 3) continue;
    for (let c = 0; c < 3; c++) muestras[c].push(foto[i * 4 + c]);
  }
  if (!muestras[0].length) {
    return { idx: new Uint32Array(0), alfa: new Float32Array(0), letra: new Uint8Array(0), vecina: new Uint8Array(0) };
  }
  const fondo = muestras.map(mediana);
  const idx: number[] = [];
  const alfa: number[] = [];
  const letra: number[] = [];
  const R = RADIO_BORDE_LOGO;
  /* Bordado blanco teñido por la tela (p. ej. letras rosadas sobre rojo): su color cae sobre la recta tela → blanco */
  const haciaBlanco = [255 - fondo[0], 255 - fondo[1], 255 - fondo[2]];
  const largoBlanco = haciaBlanco[0] ** 2 + haciaBlanco[1] ** 2 + haciaBlanco[2] ** 2;
  /* Zona de tela (cuello, cuerpo, mangas o interior) a menos de `radio` px; 0 si no hay */
  const tocaTela = (x: number, y: number, radio: number) => {
    for (let dy = -radio; dy <= radio; dy++) {
      for (let dx = -radio; dx <= radio; dx++) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= ancho || yy >= alto) continue;
        const z = zona[yy * ancho + xx];
        if ((z >= 1 && z <= 3) || z === 6) return z;
      }
    }
    return 0;
  };
  const vecina: number[] = [];
  for (let i = 0; i < n; i++) {
    /* Logos y botones (5) y el filo de las piezas conservadas (4: cuellos, puños, franjas) */
    if (zona[i] !== 5 && zona[i] !== 4) continue;
    if (zona[i] === 5 && !esBoton[i]) continue; // los logos se recomponen enteros en pintarLogos
    const x = i % ancho;
    const y = (i - x) / ancho;
    // Una pieza conservada (franja, puño) solo mezcla su primer píxel: más adentro su sombra es luz real, no tela
    const pegado = tocaTela(x, y, zona[i] === 4 ? 1 : R);
    if (!pegado) continue;
    const k0 = i * 4;
    /* Solo el filo de un logo puede ser bordado blanco teñido; el interior de botones y letras grises se conserva */
    if (zona[i] === 5 && largoBlanco > 60 * 60) {
      const d = [foto[k0] - fondo[0], foto[k0 + 1] - fondo[1], foto[k0 + 2] - fondo[2]];
      const dd = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
      const punto = d[0] * haciaBlanco[0] + d[1] * haciaBlanco[1] + d[2] * haciaBlanco[2];
      if (dd > 0 && punto / Math.sqrt(dd * largoBlanco) > 0.97) {
        idx.push(i);
        alfa.push(Math.min(1, Math.max(0, punto / largoBlanco)));
        letra.push(255, 255, 255);
        vecina.push(pegado || 2);
        continue;
      }
    }
    /* Letra (o pieza) más pura de la vecindad: el píxel de la misma zona más lejano del color de la tela */
    let mejor = i;
    let mejorD = -1;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= ancho || yy >= alto) continue;
        const j = yy * ancho + xx;
        if (zona[j] !== zona[i]) continue;
        const k = j * 4;
        const d = (foto[k] - fondo[0]) ** 2 + (foto[k + 1] - fondo[1]) ** 2 + (foto[k + 2] - fondo[2]) ** 2;
        if (d > mejorD) {
          mejorD = d;
          mejor = j;
        }
      }
    }
    const k = i * 4;
    const m = mejor * 4;
    let num = 0;
    for (let c = 0; c < 3; c++) num += (foto[k + c] - fondo[c]) * (foto[m + c] - fondo[c]);
    const a = mejorD > 0 ? Math.min(1, Math.max(0, num / mejorD)) : 1;
    if (a > 0.97) continue; // ya es letra pura
    idx.push(i);
    alfa.push(a);
    letra.push(foto[m], foto[m + 1], foto[m + 2]);
    vecina.push(pegado);
  }
  return {
    idx: Uint32Array.from(idx),
    alfa: Float32Array.from(alfa),
    letra: Uint8Array.from(letra),
    vecina: Uint8Array.from(vecina),
  };
}

const luces = new Map<string, Promise<Luz | null>>();
const variantes = new Map<string, Promise<string>>();

/** Ruta del mapa de zonas de un recorte. */
export function mapaDe(src: string): string {
  return src.replace('-recorte/', '-mascaras/').replace(/\.(webp|png)$/, '.png');
}

/** Color de una capa en la variante `hex`; null = conserva la foto. */
export function colorDeCapa(capa: CapaPrenda, hex: string): string | null {
  const c = capa.colorPorVariante;
  if (c === 'original') return null;
  if (c === 'variante') return hex;
  return c[hex.toLowerCase()] ?? c[hex.toUpperCase()] ?? hex;
}

/** URL (blob) de la prenda en ese color, capa por capa. Si algo falla devuelve la foto original. */
export function colorearPrenda(src: string, hex: string, capas: readonly CapaPrenda[]): Promise<string> {
  const clave = `${src}|${hex.toLowerCase()}|${JSON.stringify(capas)}|${usaP3()}`;
  let url = variantes.get(clave);
  if (!url) {
    urgente = src;
    if (puestos) repartir();
    url = medirLuzDe(src)
      .then((luz) => (luz ? pintar(luz, hex, capas) : src))
      .catch((e) => {
        console.error('No se pudo pintar la variante', src, hex, e); // sin esto un fallo solo se ve como «foto original»
        return src;
      });
    variantes.set(clave, url);
  }
  return url;
}

/** Calcula en segundo plano todas las variantes de una prenda, una a una, sin competir con la interacción. */
export function precargarVariantes(src: string, hexes: readonly string[], capas: readonly CapaPrenda[]): void {
  let i = 0;
  const siguiente = () => {
    if (i >= hexes.length) return;
    colorearPrenda(src, hexes[i++], capas).finally(() => enReposo(siguiente));
  };
  // Se espera a que termine la transición de página: medir la luz bloquea el hilo principal y la entrecortaría
  setTimeout(() => enReposo(siguiente), 700);
}

function enReposo(fn: () => void): void {
  if ('requestIdleCallback' in window) requestIdleCallback(fn, { timeout: 400 });
  else setTimeout(fn, 60);
}

/** Foto, zonas y luz de un recorte (compartido con la verificación de manchas). */
export function medirLuzDe(src: string): Promise<Luz | null> {
  let luz = luces.get(src);
  if (!luz) {
    luz = Promise.all([cargar(src), cargar(mapaDe(src))]).then(([img, mapa]) => medirLuz(src, img, mapa));
    // Un fallo no se guarda: la siguiente vez se reintenta
    luz.catch(() => luces.delete(src));
    luces.set(src, luz);
  }
  return luz;
}

export function cargar(src: string): Promise<HTMLImageElement> {
  return new Promise((resolver, rechazar) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolver(img);
    img.onerror = rechazar;
    img.src = src;
  });
}

export function leerPixeles(img: HTMLImageElement, ancho: number, alto: number, colorSpace: PredefinedColorSpace = 'srgb'): Uint8ClampedArray | null {
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const ctx = lienzo.getContext('2d', { willReadFrequently: true, colorSpace });
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false; // el mapa se lee sin interpolar: bordes nítidos
  ctx.drawImage(img, 0, 0, ancho, alto);
  return ctx.getImageData(0, 0, ancho, alto).data;
}

/** Píxeles de la foto y del mapa de zonas: lo único que necesita el cálculo de la luz (corre en un worker). */
interface PixelesLuz {
  foto: Uint8ClampedArray;
  pm: Uint8ClampedArray;
  ancho: number;
  alto: number;
}

/**
 * Mide la luz en un worker: es la parte pesada (más de un segundo en el hilo principal) y bloqueaba la página al
 * tocar el primer color de una tarjeta. Sin Worker (pruebas, navegador antiguo) se calcula aquí, como antes.
 */
type Resolver = (luz: Luz | null) => void;
interface Puesto {
  worker: Worker | null;
  enCurso: Resolver | null;
}
/** Prendas por medir (~1 s cada una). */
const cola: { src: string; pixeles: PixelesLuz; resolver: Resolver }[] = [];
/** El primer worker atiende la cola en orden; el segundo, solo la prenda en la que se acaba de pedir un color. */
let puestos: Puesto[] | undefined;
let urgente = '';

function crearPuesto(): Puesto {
  const puesto: Puesto = { worker: null, enCurso: null };
  const terminar = (luz: Luz | null) => {
    puesto.enCurso?.(luz);
    puesto.enCurso = null;
    repartir();
  };
  try {
    puesto.worker = new Worker(new URL('./colorear.worker', import.meta.url), { type: 'module' });
    puesto.worker.onmessage = ({ data }: MessageEvent<Luz | null>) => terminar(data);
    puesto.worker.onerror = () => {
      puesto.worker = null; // la prenda en curso se queda con la foto original; las siguientes se miden aquí
      terminar(null);
    };
  } catch {
    /* sin Worker se mide en el hilo principal */
  }
  return puesto;
}

function repartir(): void {
  puestos ??= [crearPuesto(), crearPuesto()];
  puestos.forEach((puesto, i) => {
    if (puesto.enCurso) return;
    const u = cola.findIndex((t) => t.src === urgente);
    if (u < 0 && (i || !cola.length)) return;
    const [{ pixeles, resolver }] = cola.splice(Math.max(0, u), 1);
    if (puesto.worker) {
      puesto.enCurso = resolver;
      puesto.worker.postMessage(pixeles, [pixeles.foto.buffer, pixeles.pm.buffer]);
    } else {
      resolver(medirLuzDePixeles(pixeles));
      queueMicrotask(repartir);
    }
  });
}

function medirLuz(src: string, img: HTMLImageElement, mapa: HTMLImageElement): Promise<Luz | null> {
  const ancho = img.naturalWidth;
  const alto = img.naturalHeight;
  const foto = leerPixeles(img, ancho, alto);
  const pm = leerPixeles(mapa, ancho, alto);
  if (!foto || !pm) return Promise.resolve(null);
  return new Promise((resolver) => {
    cola.push({ src, pixeles: { foto, pm, ancho, alto }, resolver });
    repartir();
  });
}

export function medirLuzDePixeles({ foto, pm, ancho, alto }: PixelesLuz): Luz | null {
  const n = ancho * alto;
  const zona = new Uint8Array(n);
  const lum = new Float32Array(n);
  let total = 0;
  for (let i = 0; i < n; i++) {
    const k = i * 4;
    const z = Math.round(pm[k] / PASO_ZONA);
    if (z < 1 || z > ZONAS.length || foto[k + 3] === 0) continue;
    zona[i] = z;
    total++;
    const r = foto[k] / 255;
    const g = foto[k + 1] / 255;
    const b = foto[k + 2] / 255;
    lum[i] = luminancia(r, g, b);
  }
  if (total === 0) return null;

  /* Pliegues: luz de cada píxel frente a la luz media local de TODA la tela de su capa (un solo campo continuo).
     Antes se medía por grupos de tono y en la frontera entre dos grupos la luz saltaba: eso dibujaba contornos
     de manchas sobre el color nuevo. */
  /* Mediana 3×3 del brillo: quita puntitos sueltos de la foto (1-2 px) que se verían como motas en el color nuevo;
     los pliegues, más anchos, se conservan */
  const luzLimpia = new Float32Array(n);
  const vecinos = new Float32Array(9);
  for (let i = 0; i < n; i++) {
    if (!zona[i]) continue;
    const x = i % ancho;
    const y = (i - x) / ancho;
    let m = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= ancho || yy >= alto) continue;
        const j = yy * ancho + xx;
        if (zona[j] === zona[i]) vecinos[m++] = lum[j];
      }
    }
    const v = vecinos.subarray(0, m).sort();
    luzLimpia[i] = v[m >> 1];
  }
  lum.set(luzLimpia);

  const delta = new Float32Array(n);
  const media = new Float32Array(n);
  const volumen = new Float32Array(n).fill(1);
  const tela = (z: number) => (z >= 1 && z <= 3) || z === 6;
  /* Dentro de la tela, las piezas que en la foto eran de otro color (mangas rojas de Subem, verde y naranja de
     Payis) se normalizan aparte: cada pieza contra su propia luz media, así toma el mismo color que el cuerpo. */
  const croma = (i: number) => {
    const k = i * 4;
    const suma = foto[k] + foto[k + 1] + foto[k + 2] || 1;
    return [foto[k] / suma, foto[k + 1] / suma] as const;
  };
  const muestrasR: number[] = [];
  const muestrasG: number[] = [];
  for (let i = 0; i < n; i += 5) {
    if (!tela(zona[i])) continue;
    const [r, g] = croma(i);
    muestrasR.push(r);
    muestrasG.push(g);
  }
  const baseR = muestrasR.length ? mediana(muestrasR) : 1 / 3;
  const baseG = muestrasG.length ? mediana(muestrasG) : 1 / 3;
  const pieza = marcarPiezas(foto, zona, ancho, alto, tela, croma, baseR, baseG);
  const otraPieza = (i: number) => pieza[i] === 1;
  /* La zona 6 (tapetas de otro tono que toman el color, interior del cuello) se ilumina aparte: una tapeta blanca
     sobre un cuerpo negro tiene otra luz media y, medida junto al cuerpo, saldría quemada */
  /* Una tapeta de dos telas (roja arriba y blanca abajo en Trimen) es una sola zona que se pinta igual, pero su luz
     no se puede suavizar a través del salto entre las dos: en la línea de unión salían píxeles con luz equivocada.
     Si la zona tiene dos tonos claramente distintos (saturación alta / baja y luz muy diferente), cada uno se
     ilumina por su lado. */
  const saturacion = (i: number) => {
    const k = i * 4;
    const mx = Math.max(foto[k], foto[k + 1], foto[k + 2]);
    return (mx - Math.min(foto[k], foto[k + 1], foto[k + 2])) / (mx + 1);
  };
  const lumAlta: number[] = [];
  const lumBaja: number[] = [];
  for (let i = 0; i < n; i += 3) {
    if (zona[i] === 6) (saturacion(i) > 0.35 ? lumAlta : lumBaja).push(lum[i]);
  }
  const dividirInterior =
    lumAlta.length >= 130 && lumBaja.length >= 130 && Math.abs(mediana(lumAlta) - mediana(lumBaja)) > 0.3;
  const interiorSaturado = (i: number) => zona[i] === 6 && saturacion(i) > 0.35;
  const regiones: ((i: number) => boolean)[] = [
    (i) => tela(zona[i]) && zona[i] !== 6 && !otraPieza(i),
    (i) => tela(zona[i]) && zona[i] !== 6 && otraPieza(i),
    (i) => zona[i] === 6 && !(dividirInterior && interiorSaturado(i)),
    (i) => dividirInterior && interiorSaturado(i),
    (i) => zona[i] === 4,
    (i) => zona[i] === 5,
  ];
  for (const enRegion of regiones) {
    const peso = new Float32Array(n);
    const sumaLuz = new Float32Array(n);
    let hay = false;
    for (let i = 0; i < n; i++) {
      if (!zona[i] || !enRegion(i)) continue;
      peso[i] = 1;
      sumaLuz[i] = lum[i];
      hay = true;
    }
    if (!hay) continue;
    const densidad = suavizar(peso, ancho, alto);
    const luzMedia = suavizar(sumaLuz, ancho, alto);
    const medias: number[] = [];
    for (let i = 0; i < n; i++) {
      if (peso[i] && densidad[i] > 1e-3) {
        media[i] = luzMedia[i] / densidad[i];
        delta[i] = lum[i] - media[i];
        if (i % 7 === 0) medias.push(media[i]);
      }
    }
    /* Volumen: además de los pliegues, la luz amplia de la foto (costados y bajo el pecho más oscuros). Sin ella la
       tela pintada salía plana, como dibujada */
    if (medias.length) {
      const base = Math.max(1e-3, mediana(medias));
      for (let i = 0; i < n; i++) {
        if (peso[i] && densidad[i] > 1e-3) volumen[i] = Math.min(1.25, Math.max(0.6, 1 + VOLUMEN * (media[i] / base - 1)));
      }
    }
  }
  centrarVolumen(volumen, zona);
  const volumenTela = extenderVolumenTela(volumen, zona, ancho, alto);
  const enDetalles = new Float32Array(n);
  for (let i = 0; i < n; i++) if (zona[i] === 4) enDetalles[i] = 1;
  const cercaDetalles = desenfocar(desenfocar(enDetalles, ancho, alto, RADIO_TRANSICION), ancho, alto, RADIO_TRANSICION);

  limitarTextura(delta, zona, ancho, alto);
  centrarPorZona(delta, media, zona, ancho, alto);

  const { esBoton, ...botones } = medirRelieveBotones(zona, foto, ancho, alto);
  const bordeLogo = medirBordeLogo(foto, zona, esBoton, ancho, alto);
  const logos = medirLogos(foto, zona, esBoton, ancho, alto);

  /* El mapa marca también el halo de alfa bajo del recorte; los píxeles fuera de toda zona quedan en 0 */
  for (let i = 0; i < n; i++) if (Math.round(pm[i * 4] / PASO_ZONA) === ZONAS.length + 1) zona[i] = ZONAS.length + 1;
  return { ancho, alto, foto, zona, delta, media, volumen, volumenTela, cercaDetalles, bordeLogo, logos, ...botones };
}

/** Media del volumen del cuerpo (zona 2) alrededor de cada píxel, pesada solo con píxeles de cuerpo (≈ 36 px de alcance). */
function extenderVolumenTela(volumen: Float32Array, zona: Uint8Array, ancho: number, alto: number): Float32Array {
  const n = ancho * alto;
  const peso = new Float32Array(n);
  const valor = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    if (zona[i] !== 2) continue;
    peso[i] = 1;
    valor[i] = volumen[i];
  }
  const p = suavizar(peso, ancho, alto);
  const v = suavizar(valor, ancho, alto);
  // Donde no hay cuerpo cerca (entre letras y el borde de la prenda) se pasa de a poco a una media más amplia: con un
  // valor fijo quedaba un rectángulo de otro tono (el alcance del desenfoque de caja es rectangular)
  const RADIO_AMPLIO = 60;
  const p2 = desenfocar(desenfocar(peso.slice(), ancho, alto, RADIO_AMPLIO), ancho, alto, RADIO_AMPLIO);
  const v2 = desenfocar(desenfocar(valor.slice(), ancho, alto, RADIO_AMPLIO), ancho, alto, RADIO_AMPLIO);
  const salida = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const cerca = p[i] > 1e-6 ? v[i] / p[i] : 1;
    const amplia = p2[i] > 1e-6 ? v2[i] / p2[i] : 1;
    const w = p[i] / (p[i] + 0.05);
    salida[i] = w * cerca + (1 - w) * amplia;
  }
  return salida;
}

/**
 * El volumen se centra en 1 para que el color plano siga siendo el HEX elegido. Cuello, cuerpo y mangas son una
 * misma tela: se centran juntos (centrados por separado, la unión manga/cuerpo dibujaba una línea).
 */
function centrarVolumen(volumen: Float32Array, zona: Uint8Array): void {
  const grupo = (z: number) => (z >= 1 && z <= 3 ? 1 : z);
  const muestras = new Map<number, number[]>();
  for (let i = 0; i < zona.length; i += 5) {
    if (!zona[i]) continue;
    const g = grupo(zona[i]);
    (muestras.get(g) ?? muestras.set(g, []).get(g)!).push(volumen[i]);
  }
  const centro = new Map([...muestras].map(([g, v]) => [g, mediana(v) || 1]));
  for (let i = 0; i < zona.length; i++) if (zona[i]) volumen[i] /= centro.get(grupo(zona[i])) ?? 1;
}

/**
 * El color plano de cada zona debe ser el HEX elegido: la mayoría de sus píxeles (la mediana) toma la luz 1.
 * Con la media local, las costuras y sombras oscuras bajan la media y en una tela clara casi toda la zona salía más
 * clara que el color (ΔE de 3 a 10). Se centra `delta` en la mediana del interior de cada zona (píxeles a 3 px o más
 * de su borde; si es muy chica, todos) y `media` se corrige igual. Se hace al final, con la luz ya definitiva.
 */
function centrarPorZona(delta: Float32Array, media: Float32Array, zona: Uint8Array, ancho: number, alto: number): void {
  const n = ancho * alto;
  const interiores = new Map<number, number[]>();
  const todas = new Map<number, number[]>();
  for (let i = 0; i < n; i += 3) {
    const z = zona[i];
    if (!z) continue;
    (todas.get(z) ?? todas.set(z, []).get(z)!).push(delta[i]);
    const x = i % ancho;
    if (x < 3 || x >= ancho - 3 || i < 3 * ancho || i >= n - 3 * ancho) continue;
    if (zona[i - 3] === z && zona[i + 3] === z && zona[i - 3 * ancho] === z && zona[i + 3 * ancho] === z) {
      (interiores.get(z) ?? interiores.set(z, []).get(z)!).push(delta[i]);
    }
  }
  const mediana = new Map<number, number>();
  for (const [z, v] of todas) {
    // 20 muestras de cada 3 px = ~60 px interiores, el mínimo con que la auditoría da por plana una zona
    const m = (interiores.get(z)?.length ?? 0) >= 20 ? interiores.get(z)! : v;
    m.sort((a, b) => a - b);
    mediana.set(z, m[m.length >> 1]);
  }
  for (let i = 0; i < n; i++) {
    const z = zona[i];
    if (!z) continue;
    const m = mediana.get(z) ?? 0;
    delta[i] -= m;
    media[i] += m;
  }
}

/** Píxeles de la prenda en `hex`, capa por capa: color × luz. Se parte siempre de una copia limpia de la foto. */
export function pintarPixeles(luz: Luz, hex: string, capas: readonly CapaPrenda[]): Uint8ClampedArray<ArrayBuffer> {
  const { foto, zona, delta, media, volumen, volumenTela, cercaDetalles } = luz;
  const px = new Uint8ClampedArray(foto);
  /* Color resuelto por zona (índice = número de zona) */
  const porZona: ([number, number, number, number, number] | null)[] = [null];
  const planaZona: boolean[] = [false];
  for (const nombre of ZONAS) {
    const capa = capas.find((c) => c.zona === nombre);
    planaZona.push(!!capa?.plana);
    const color = capa ? colorDeCapa(capa, hex) : null;
    if (!color) {
      porZona.push(null);
      continue;
    }
    const [r, g, b] = aRgb(color);
    // Tope de luz: ningún canal pasa de 255, así un brillo no recorta un canal y desvía el tono (naranja → amarillo)
    porZona.push([r, g, b, Math.max(0.02, luminancia(r / 255, g / 255, b / 255)), Math.min(TOPE_LUZ, 255 / Math.max(r, g, b, 1))]);
  }
  for (let i = 0; i < zona.length; i++) {
    const destino = porZona[zona[i]];
    if (!destino) continue;
    const [r, g, b, luzColor, tope] = destino;
    if (planaZona[zona[i]]) {
      // Capa plana: el color tal cual, solo con el volumen amplio (sin pliegues ni sombras de relieve de la foto)
      const k = i * 4;
      const v = Math.min(tope, volumenTela[i]);
      px[k] = r * v;
      px[k + 1] = g * v;
      px[k + 2] = b * v;
      continue;
    }
    /* Pliegues: contraste de la foto frente a su luz local. Si la foto era más oscura que el color nuevo (negro →
       amarillo) se mide contra una luz intermedia: contra la del color claro los pliegues casi desaparecían (tela
       plana, como dibujada) y contra la de la foto negra el grano del tejido se volvía motas */
    const referencia = Math.max(media[i], Math.min(luzColor, LUZ_PLIEGUE));
    let sombra = Math.max(0.35, volumen[i] * (1 + (delta[i] * INTENSIDAD_PLIEGUE) / referencia));
    if (planaZona[4] && cercaDetalles[i] > 0) {
      // Junto a una zona lisa (tela que rodea un bordado) la luz de la foto se funde con la lisa: sin borde visible
      const w = Math.min(1, cercaDetalles[i] * 2);
      sombra = w * Math.min(tope, volumenTela[i]) + (1 - w) * sombra;
    }
    const k = i * 4;
    // En un color oscuro (negro) el tope es TOPE_LUZ, no el 255: ahí el brillo solo blanqueaba las costuras
    const brillo = tope < TOPE_LUZ ? Math.min(TOPE_BRILLO, Math.max(0, sombra - tope) * BRILLO) : 0;
    sombra = Math.min(tope, sombra);
    px[k] = r * sombra + (255 - r * sombra) * brillo;
    px[k + 1] = g * sombra + (255 - g * sombra) * brillo;
    px[k + 2] = b * sombra + (255 - b * sombra) * brillo;
  }
  /* Filo de logos, botones y piezas conservadas: la pieza se mezcla con el color nuevo de la tela vecina (no con
     el de la foto). Si la tela vecina no se pinta en esta variante, el filo queda como en la foto. */
  const { idx, alfa, letra, vecina } = luz.bordeLogo;
  for (let j = 0; j < idx.length; j++) {
    const zPieza = zona[idx[j]];
    const tela = porZona[vecina[j]];
    if (!tela || porZona[zPieza]) continue;
    const k = idx[j] * 4;
    const a = alfa[j];
    px[k] = a * letra[j * 3] + (1 - a) * tela[0];
    px[k + 1] = a * letra[j * 3 + 1] + (1 - a) * tela[1];
    px[k + 2] = a * letra[j * 3 + 2] + (1 - a) * tela[2];
  }
  /* Logos: su tinta sobre el color nuevo (sin halo del color viejo) y legible con cualquier color */
  pintarLogos(luz.logos, foto, px, (z) => porZona[z] ?? null);
  mezclarFronteras(luz, px, (z) => z >= 1 && z <= ZONAS.length && !!porZona[z]);
  /* Botones a juego: el color nuevo de su tela con la luz propia del botón (no un disco plano) */
  const ten = luz.botonesTenidos;
  for (let j = 0; j < ten.idx.length; j++) {
    const tela = porZona[ten.vecina[j]];
    if (!tela) continue;
    // Mismo contraste que los pliegues: en un botón negro teñido de claro, el brillo no se multiplica hasta quemarse
    const [luzPx, luzTela] = [ten.luz[2 * j], ten.luz[2 * j + 1]];
    const s = Math.min(tela[4], Math.max(0.3, 1 + ((luzPx - luzTela) * INTENSIDAD_PLIEGUE) / Math.max(luzTela, Math.min(tela[3], LUZ_PLIEGUE))));
    const k = ten.idx[j] * 4;
    px[k] = tela[0] * s;
    px[k + 1] = tela[1] * s;
    px[k + 2] = tela[2] * s;
  }
  /* Relieve de los botones: solo donde la tela de alrededor se pinta (si no, la foto ya trae su propia sombra) */
  const { idx: iBoton, factor } = luz.relieveBotones;
  for (let j = 0; j < iBoton.length; j++) {
    const z = zona[iBoton[j]];
    if (z !== 5 && !porZona[z]) continue;
    const k = iBoton[j] * 4;
    px[k] *= factor[j];
    px[k + 1] *= factor[j];
    px[k + 2] *= factor[j];
  }
  return px;
}

/** Ancho (px) de la franja de mezcla a cada lado de la frontera entre tela pintada y pieza conservada. */
const RADIO_FRONTERA = 2;
/** Radio (px) de la vecindad con que se estiman el tono de la tela y el de la pieza junto a cada píxel. */
const RADIO_MUESTRA = 3;

/**
 * Frontera entre tela pintada y pieza conservada (puño, cuello de otro tono, franja, logo, maniquí). En la foto
 * esos píxeles mezclan los dos tonos; pintarlos enteros o dejarlos enteros dibujaba halos claros u oscuros y bordes
 * dentados. Cada píxel de la franja se descompone en «parte tela» (a) y «parte pieza» con el tono medio de cada
 * lado en su vecindad, y solo la parte tela se cambia por el color nuevo: un antialias limpio en cualquier camisa.
 */
function mezclarFronteras(luz: Luz, px: Uint8ClampedArray, pintada: (z: number) => boolean): void {
  const { foto, zona, ancho, alto } = luz;
  const n = ancho * alto;
  // 0 fuera, 1 tela pintada, 2 pieza conservada de un solo tono (franja, puño, cuello de otro color). Logos (5) y
  // maniquí (7) quedan fuera: los logos tienen su propia recomposición y en la piedra la mezcla dejaba rayas pálidas
  // (su borde ya lo define el mapa)
  const clase = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const z = zona[i];
    if (!z) continue;
    if (pintada(z)) clase[i] = 1;
    else if (z === 4) clase[i] = 2;
  }
  const frontera = new Uint8Array(n);
  const R = RADIO_FRONTERA;
  for (let i = 0; i < n; i++) {
    const c = clase[i];
    if (!c) continue;
    const x = i % ancho;
    const y = (i - x) / ancho;
    busqueda: for (let dy = -R; dy <= R; dy++) {
      const yy = y + dy;
      if (yy < 0 || yy >= alto) continue;
      for (let dx = -R; dx <= R; dx++) {
        const xx = x + dx;
        if (xx < 0 || xx >= ancho) continue;
        const o = clase[yy * ancho + xx];
        if (o && o !== c) {
          frontera[i] = 1;
          break busqueda;
        }
      }
    }
  }
  const salida = new Uint8ClampedArray(px);
  const S = RADIO_MUESTRA;
  // Por lado de tela: [foto rgb, pintada rgb, cuántos] de píxeles puros (0..6) y de la franja (7..13)
  const suma = new Float64Array(14);
  for (let i = 0; i < n; i++) {
    if (!frontera[i]) continue;
    const x = i % ancho;
    const y = (i - x) / ancho;
    // Medias de cada lado: preferentemente con píxeles fuera de la franja (tonos puros)
    suma.fill(0);
    for (let dy = -S; dy <= S; dy++) {
      const yy = y + dy;
      if (yy < 0 || yy >= alto) continue;
      for (let dx = -S; dx <= S; dx++) {
        const xx = x + dx;
        if (xx < 0 || xx >= ancho) continue;
        const j = yy * ancho + xx;
        const c = clase[j];
        if (!c) continue;
        const k = j * 4;
        const base = frontera[j] ? 7 : 0;
        if (c === 1) {
          suma[base] += foto[k];
          suma[base + 1] += foto[k + 1];
          suma[base + 2] += foto[k + 2];
          suma[base + 3] += px[k];
          suma[base + 4] += px[k + 1];
          suma[base + 5] += px[k + 2];
          suma[base + 6] += 1;
        }
      }
    }
    let piezaR = 0;
    let piezaG = 0;
    let piezaB = 0;
    let nPieza = 0;
    let piezaPuraR = 0;
    let piezaPuraG = 0;
    let piezaPuraB = 0;
    let nPiezaPura = 0;
    for (let dy = -S; dy <= S; dy++) {
      const yy = y + dy;
      if (yy < 0 || yy >= alto) continue;
      for (let dx = -S; dx <= S; dx++) {
        const xx = x + dx;
        if (xx < 0 || xx >= ancho) continue;
        const j = yy * ancho + xx;
        if (clase[j] !== 2) continue;
        const k = j * 4;
        if (frontera[j]) {
          piezaR += foto[k];
          piezaG += foto[k + 1];
          piezaB += foto[k + 2];
          nPieza++;
        } else {
          piezaPuraR += foto[k];
          piezaPuraG += foto[k + 1];
          piezaPuraB += foto[k + 2];
          nPiezaPura++;
        }
      }
    }
    const puros = suma[6] > 0;
    const t = puros ? 0 : 7;
    const nTela = suma[t + 6];
    const nP = nPiezaPura || nPieza;
    if (!nTela || !nP) continue;
    const B = [suma[t] / nTela, suma[t + 1] / nTela, suma[t + 2] / nTela];
    const P = [suma[t + 3] / nTela, suma[t + 4] / nTela, suma[t + 5] / nTela];
    const K = nPiezaPura
      ? [piezaPuraR / nPiezaPura, piezaPuraG / nPiezaPura, piezaPuraB / nPiezaPura]
      : [piezaR / nPieza, piezaG / nPieza, piezaB / nPieza];
    const d = [B[0] - K[0], B[1] - K[1], B[2] - K[2]];
    const dd = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
    if (dd < 20 * 20) continue; // tela y pieza casi del mismo tono: no hay frontera que mezclar
    const k = i * 4;
    const p = [foto[k], foto[k + 1], foto[k + 2]];
    const a = Math.min(1, Math.max(0, ((p[0] - K[0]) * d[0] + (p[1] - K[1]) * d[1] + (p[2] - K[2]) * d[2]) / dd));
    if (clase[i] === 1) {
      // Tela pintada: su color con sombra, con la parte de pieza que tenía en la foto. Al menos la mitad es color
      // nuevo: si tela y pieza se parecían en la foto (tapeta blanca sobre panel blanco) la estimación daba «todo
      // pieza» y el píxel quedaba sin pintar
      const t = Math.max(a, 0.5);
      for (let c = 0; c < 3; c++) salida[k + c] = t * px[k + c] + (1 - t) * K[c];
    } else {
      // Pieza conservada: se cambia solo la parte de tela que asomaba en el píxel
      for (let c = 0; c < 3; c++) salida[k + c] = p[c] + a * (P[c] - B[c]);
    }
  }
  px.set(salida);
}

/** 1 en los píxeles cuyo color sale de la variante: zona pintada o botón a juego con su tela. */
export function pixelesPintados({ zona, botonesTenidos }: Luz, hex: string, capas: readonly CapaPrenda[]): Uint8Array {
  const zonas = [false, ...ZONAS.map((nombre) => capas.some((c) => c.zona === nombre && colorDeCapa(c, hex) !== null))];
  const pintado = new Uint8Array(zona.length);
  for (let i = 0; i < zona.length; i++) if (zonas[zona[i]]) pintado[i] = 1;
  botonesTenidos.idx.forEach((i, j) => {
    if (zonas[botonesTenidos.vecina[j]]) pintado[i] = 1;
  });
  return pintado;
}

function pintar(luz: Luz, hex: string, capas: readonly CapaPrenda[]): Promise<string> {
  const lienzo = document.createElement('canvas');
  lienzo.width = luz.ancho;
  lienzo.height = luz.alto;
  const colorSpace: PredefinedColorSpace = usaP3() ? 'display-p3' : 'srgb';
  const ctx = lienzo.getContext('2d', { colorSpace });
  if (!ctx) return Promise.reject(new Error('sin canvas'));
  const px = pintarPixeles(luz, hex, capas);
  if (colorSpace === 'display-p3') conservarEnP3(px, pixelesPintados(luz, hex, capas));
  ctx.putImageData(new ImageData(px, luz.ancho, luz.alto, { colorSpace }), 0, 0);
  // PNG sin pérdida: WebP/JPEG submuestrean el croma y el color de una zona se corre a la de al lado (halos)
  return new Promise((resolver, rechazar) =>
    lienzo.toBlob((blob) => (blob ? resolver(URL.createObjectURL(blob)) : rechazar(new Error('toBlob'))), 'image/png'),
  );
}

/**
 * Piezas de tela que en la foto eran de otro color (mangas rojas de Subem, verde y naranja de Payis): 1 si el
 * píxel pertenece a una. Un píxel de matiz distinto solo cuenta si forma parte de una región grande y claramente de
 * otro color. Las sombras de un pliegue también cambian un poco el matiz y antes se trataban como pieza aparte: la
 * luz saltaba en su borde y dibujaba rayas dentadas a lo largo de los pliegues (Versa, Clintec, Ardey, Trimen).
 */
function marcarPiezas(
  foto: Uint8ClampedArray,
  zona: Uint8Array,
  ancho: number,
  alto: number,
  tela: (z: number) => boolean,
  croma: (i: number) => readonly [number, number],
  baseR: number,
  baseG: number,
): Uint8Array {
  const n = ancho * alto;
  const distancia = new Float32Array(n);
  const candidata = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    if (!tela(zona[i])) continue;
    const k = i * 4;
    if (foto[k] + foto[k + 1] + foto[k + 2] <= 64) continue; // en lo muy oscuro el matiz no es fiable
    const [r, g] = croma(i);
    distancia[i] = Math.hypot(r - baseR, g - baseG);
    if (distancia[i] > 0.12) candidata[i] = 1;
  }
  // Regiones conectadas (8 vecinos): se quedan solo las de AREA_PIEZA px o más y matiz medio a ≥ DISTANCIA_PIEZA
  const pieza = new Uint8Array(n);
  const visto = new Uint8Array(n);
  const pila = new Int32Array(n);
  const region: number[] = [];
  for (let s = 0; s < n; s++) {
    if (!candidata[s] || visto[s]) continue;
    let tope = 0;
    let suma = 0;
    region.length = 0;
    pila[tope++] = s;
    visto[s] = 1;
    while (tope) {
      const i = pila[--tope];
      region.push(i);
      suma += distancia[i];
      const x = i % ancho;
      const y = (i - x) / ancho;
      for (let dy = -1; dy <= 1; dy++) {
        const yy = y + dy;
        if (yy < 0 || yy >= alto) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= ancho) continue;
          const j = yy * ancho + xx;
          if (candidata[j] && !visto[j]) {
            visto[j] = 1;
            pila[tope++] = j;
          }
        }
      }
    }
    if (region.length >= AREA_PIEZA && suma / region.length >= DISTANCIA_PIEZA) for (const i of region) pieza[i] = 1;
  }
  return pieza;
}

/** Atenúa la textura fina de la tela cuando supera TOPE_TEXTURA (ver arriba). Modifica `delta`. */
function limitarTextura(delta: Float32Array, zona: Uint8Array, ancho: number, alto: number): void {
  const n = ancho * alto;
  const peso = new Float32Array(n);
  const valor = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const z = zona[i];
    if ((z >= 1 && z <= 3) || z === 6) {
      peso[i] = 1;
      valor[i] = delta[i];
    }
  }
  // Media local de la luz solo con píxeles de tela: lo que queda por encima o por debajo es la textura fina
  const densidad = desenfocar(peso.slice(), ancho, alto, RADIO_TEXTURA);
  const media = desenfocar(valor, ancho, alto, RADIO_TEXTURA);
  let suma = 0;
  let suma2 = 0;
  let cuenta = 0;
  for (let i = 0; i < n; i++) {
    if (!peso[i]) continue;
    media[i] = densidad[i] > 1e-3 ? media[i] / densidad[i] : delta[i];
    if (densidad[i] < 0.999) continue; // se mide solo en el interior: costuras y bordes no son textura
    const t = delta[i] - media[i];
    suma += t;
    suma2 += t * t;
    cuenta++;
  }
  if (!cuenta) return;
  const m = suma / cuenta;
  const desv = Math.sqrt(Math.max(0, suma2 / cuenta - m * m));
  if (desv <= TOPE_TEXTURA) return;
  const k = TOPE_TEXTURA / desv;
  for (let i = 0; i < n; i++) if (peso[i]) delta[i] = media[i] + (delta[i] - media[i]) * k;
}

/** Dos pasadas de media móvil (≈ desenfoque gaussiano). Devuelve un arreglo nuevo. */
function suavizar(v: Float32Array, ancho: number, alto: number): Float32Array {
  return desenfocar(desenfocar(v.slice(), ancho, alto, RADIO_PLIEGUE), ancho, alto, RADIO_PLIEGUE);
}

/** Media móvil horizontal y vertical de radio `r`. Reutiliza `v`. */
function desenfocar(v: Float32Array, ancho: number, alto: number, r: number): Float32Array {
  const tmp = new Float32Array(Math.max(ancho, alto));
  const pasada = (inicio: number, paso: number, largo: number) => {
    let acum = 0;
    for (let j = 0; j < largo; j++) tmp[j] = v[inicio + j * paso];
    for (let j = 0; j < Math.min(r, largo); j++) acum += tmp[j];
    for (let j = 0; j < largo; j++) {
      if (j + r < largo) acum += tmp[j + r];
      if (j - r - 1 >= 0) acum -= tmp[j - r - 1];
      v[inicio + j * paso] = acum / (2 * r + 1);
    }
  };
  for (let y = 0; y < alto; y++) pasada(y * ancho, 1, ancho);
  for (let x = 0; x < ancho; x++) pasada(x, ancho, alto);
  return v;
}

function mediana(v: number[]): number {
  v.sort((x, y) => x - y);
  return v[Math.floor(v.length / 2)];
}

export function luminancia(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function aRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

