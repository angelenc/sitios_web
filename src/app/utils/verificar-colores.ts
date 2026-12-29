/**
 * Prueba de manchas de las variantes de color (solo en desarrollo; en la consola queda `window.verificarColores`).
 *
 * verificarPixeles(): para las 17 camisas, cada zona y cada cambio de color anterior → nuevo (el original y los
 *   6 colores en todos los sentidos), genera la variante con el mismo código que usa la página y revisa píxel a
 *   píxel la imagen final:
 *   - zona pintada: mancha = píxel cuya cromaticidad se aleja del color objetivo más que TOLERANCIA y queda más
 *     cerca del color anterior (o del color original de la foto en ese píxel);
 *   - zona conservada: mancha = píxel alterado respecto a la foto; en 'detalles' además cuenta como mancha la
 *     tela con el tono base de la camisa que quedó sin pintar (grupos de 8 px o más, fuera del filo de la silueta);
 *   - mangas: el tono medio debe coincidir con el del cuerpo;
 *   - silueta: ningún píxel visible puede quedar fuera de una zona (halo del recorte).
 * verificarTransiciones(): en la página de producto abierta, recorre todos los pares de colores con los botones
 *   y comprueba que la imagen visible al final sea exactamente la variante nueva y que la capa de fundido nunca
 *   muestre una imagen sin terminar.
 */
import { PRODUCTOS } from '../data/productos.data';
import { CapaPrenda, ColorProducto, Producto, ZONAS, Zona } from '../models/producto.model';
import { Luz, aRgb, cargar, colorDeCapa, colorearPrenda, leerPixeles, luminancia, medirLuzDe, pixelesPintados } from './colorear';
import { usaP3 } from './p3';
import { GROSOR_TRAZO_FINO, contraste, luzRelativa, tintaLegible } from './logos';

/** Distancia máxima de cromaticidad (r/(r+g+b), g/(r+g+b)) frente al color objetivo: absorbe compresión WebP. */
const TOLERANCIA = 0.05;
/** % máximo de píxeles con mancha por zona para dar OK (bordes de 1 px con ruido de compresión). */
const MAX_MANCHA = 0.2;
/** Variación máxima por canal en zonas conservadas (compresión WebP del resultado). */
const TOL_CONSERVADO = 14;
/** Contraste (WCAG) mínimo de un píxel de tinta del logo contra la tela nueva; por debajo cuenta como ilegible. */
const LEGIBLE = 1.8;
/** % máximo de tinta ilegible por camisa (degradados y sombras internas del bordado bajan algunos píxeles). */
const MAX_ILEGIBLE = 15;
/** % máximo de tela que se pinta y quedó igual que la foto (ruido de compresión en uno o dos píxeles). */
const MAX_SIN_RELLENAR = 0.02;
/** Tamaño máximo (px) de un pedazo de pieza conservada para contarlo como isla suelta dentro de la tela. */
const MAX_ISLA = 20;
/** % máximo del filo de los logos que sigue pareciéndose a la tela vieja. */
const MAX_HALO = 2;

export interface FilaReporte {
  camisa: string;
  zona: Zona | 'silueta' | 'logos legibles' | 'sin rellenar' | 'islas';
  anterior: string;
  nuevo: string;
  resultado: 'OK' | 'FALLA';
  mancha: number;
  nota?: string;
}

/**
 * Ancho (px) de la banda de borde de cada zona pintada que no cuenta como mancha: ahí la imagen mezcla a propósito
 * el color nuevo con la pieza vecina (antialias de 1-2 px) y con el relieve de los botones. Con 0 se mide todo;
 * se puede cambiar desde la consola con `verificarColores.fijarMargenBorde(n)`.
 */
export let MARGEN_BORDE = 3;
export function fijarMargenBorde(px: number): void {
  MARGEN_BORDE = px;
}

/** Primeras manchas encontradas (para depurar desde la consola). */
export const manchasVistas: { camisa: string; zona: string; anterior: string; nuevo: string; x: number; y: number }[] = [];

/** Píxeles mínimos conectados para que la tela del tono base sin pintar cuente como mancha visible. */
const MIN_GRUPO = 8;

/** Cuántos píxeles marcados pertenecen a grupos conectados (4 vecinos) de al menos `minimo` píxeles. */
function pixelesEnGrupos(marca: Uint8Array, ancho: number, minimo: number): number {
  const visto = new Uint8Array(marca.length);
  const pila: number[] = [];
  let total = 0;
  for (let i = 0; i < marca.length; i++) {
    if (!marca[i] || visto[i]) continue;
    let tam = 0;
    pila.push(i);
    visto[i] = 1;
    while (pila.length) {
      const j = pila.pop()!;
      tam++;
      const x = j % ancho;
      for (const v of [x > 0 ? j - 1 : -1, x < ancho - 1 ? j + 1 : -1, j - ancho, j + ancho]) {
        if (v >= 0 && v < marca.length && marca[v] && !visto[v]) {
          visto[v] = 1;
          pila.push(v);
        }
      }
    }
    if (tam >= minimo) total += tam;
  }
  return total;
}

const ORIGINAL: ColorProducto = { nombre: 'Original', hex: '' };

function croma(r: number, g: number, b: number): [number, number] {
  const s = r + g + b || 1;
  return [r / s, g / s];
}

function dist(a: [number, number], b: [number, number]): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

/**
 * Píxeles de una variante. Si la imagen es P3, lo pintado se lee en display-p3 (los mismos números que se escribieron)
 * y lo conservado en sRGB, para compararlo con la foto.
 */
async function pixelesDe(url: string, luz: Luz, hex: string, capas: readonly CapaPrenda[]): Promise<Uint8ClampedArray> {
  const { ancho, alto } = luz;
  const img = await cargar(url);
  const px = leerPixeles(img, ancho, alto);
  if (!px) throw new Error('sin canvas');
  if (usaP3()) {
    const p3 = leerPixeles(img, ancho, alto, 'display-p3')!;
    const pintado = pixelesPintados(luz, hex, capas);
    for (let i = 0; i < pintado.length; i++) if (pintado[i]) px.set(p3.subarray(i * 4, i * 4 + 4), i * 4);
  }
  return px;
}

function redondear(x: number): number {
  return Math.round(x * 1000) / 1000;
}

/** Revisa una camisa en todos los pares de colores. */
export async function verificarCamisa(p: Producto): Promise<FilaReporte[]> {
  const capas = p.capas ?? [];
  const luz = await medirLuzDe(p.recorte!);
  if (!luz) throw new Error(`${p.slug}: no se pudo leer el recorte o el mapa`);
  const { ancho, alto, foto, zona } = luz;
  const n = ancho * alto;
  /* El contorno de logos y botones se vuelve a mezclar con el color nuevo a propósito: no cuenta como alterado */
  const esBorde = new Uint8Array(n);
  for (const i of luz.bordeLogo.idx) esBorde[i] = 1;
  for (const i of luz.relieveBotones.idx) esBorde[i] = 1; // borde y sombra de los botones: también por diseño
  for (const i of luz.botonesTenidos.idx) esBorde[i] = 1; // botones a juego: se tiñen con la tela a propósito
  for (const i of luz.logos.idx) esBorde[i] = 1; // logos: se recomponen sobre la tela nueva (se miden aparte, abajo)
  /* Franja de 2 px de una pieza conservada junto a la tela: se funde con el color nuevo (mezclarFronteras) */
  for (let i = 0; i < n; i++) {
    if (luz.zona[i] !== 4) continue;
    const x = i % ancho;
    const y = (i - x) / ancho;
    for (let dy = -2; dy <= 2 && !esBorde[i]; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= ancho || yy >= alto) continue;
        const z = luz.zona[yy * ancho + xx];
        if ((z >= 1 && z <= 3) || z === 6) {
          esBorde[i] = 1;
          break;
        }
      }
    }
  }
  const filas: FilaReporte[] = [];
  const capaDe = (z: Zona): CapaPrenda | undefined => capas.find((c) => c.zona === z);

  /* Silueta: todo píxel visible de la prenda debe tener zona */
  let visibles = 0;
  let sinZona = 0;
  for (let i = 0; i < n; i++) {
    if (foto[i * 4 + 3] === 0) continue;
    visibles++;
    if (zona[i] === 0) sinZona++;
  }
  const pctSinZona = (100 * sinZona) / visibles;
  filas.push({
    camisa: p.nombre, zona: 'silueta', anterior: '—', nuevo: 'todos', mancha: redondear(pctSinZona),
    resultado: pctSinZona <= MAX_MANCHA ? 'OK' : 'FALLA', nota: 'píxeles visibles sin zona',
  });

  /* Tono base de la foto: mediana de la cromaticidad y luz de las zonas que se pintan */
  const pintadas = new Set(capas.filter((c) => c.colorPorVariante !== 'original').map((c) => ZONAS.indexOf(c.zona) + 1));
  const muestrasR: number[] = [];
  const muestrasG: number[] = [];
  const muestrasL: number[] = [];
  for (let i = 0; i < n; i += 7) {
    if (!pintadas.has(zona[i])) continue;
    const k = i * 4;
    const [cr, cg] = croma(foto[k], foto[k + 1], foto[k + 2]);
    muestrasR.push(cr);
    muestrasG.push(cg);
    muestrasL.push(luminancia(foto[k] / 255, foto[k + 1] / 255, foto[k + 2] / 255));
  }
  const mediana = (v: number[]) => v.sort((a, b) => a - b)[Math.floor(v.length / 2)] ?? 0;
  const base: [number, number] = [mediana(muestrasR), mediana(muestrasG)];
  const luzBase = mediana(muestrasL);
  /* En telas neutras (gris, negro, blanco) el tono no separa piezas: solo la luz, con margen más fino */
  const tolLuz = dist(base, [1 / 3, 1 / 3]) < 0.02 ? 0.04 : 0.1;

  /* Islas: pedacitos (≤ 20 px) de pieza conservada rodeados por completo de tela que se pinta. En la foto eran
     tela, sombra o restos de un contorno; conservados quedan como motas del color viejo sobre el color nuevo */
  const islas = islasConservadas(zona, ancho, alto, pintadas);
  filas.push({
    camisa: p.nombre, zona: 'islas', anterior: '—', nuevo: 'todos', mancha: islas,
    resultado: islas === 0 ? 'OK' : 'FALLA', nota: `${islas} px de pieza conservada sueltos dentro de la tela`,
  });

  const estados = [ORIGINAL, ...p.colores];
  for (const nuevo of p.colores) {
    const out = await pixelesDe(await colorearPrenda(p.recorte!, nuevo.hex, capas), luz, nuevo.hex, capas);
    const medianaZona: Partial<Record<Zona, [number, number]>> = {};

    /* Sin rellenar: píxel de tela que se pinta y quedó igual que en la foto (también en bordes y costuras, que la
       prueba de tono omite), cuando el color nuevo está lejos del de la foto en ese píxel */
    let tela = 0;
    let sinRellenar = 0;
    for (let i = 0; i < n; i++) {
      const z = zona[i];
      if (!pintadas.has(z) || foto[i * 4 + 3] < 8) continue;
      const capa = capaDe(ZONAS[z - 1]);
      const color = capa ? colorDeCapa(capa, nuevo.hex) : null;
      if (!color) continue;
      const [r, g, b] = aRgb(color);
      const k = i * 4;
      tela++;
      const igual = Math.max(Math.abs(out[k] - foto[k]), Math.abs(out[k + 1] - foto[k + 1]), Math.abs(out[k + 2] - foto[k + 2])) <= 6;
      if (igual && Math.hypot(foto[k] - r, foto[k + 1] - g, foto[k + 2] - b) > 60) sinRellenar++;
    }
    const pctSin = tela ? (100 * sinRellenar) / tela : 0;
    for (const anterior of estados) {
      if (anterior === nuevo) continue;
      filas.push({
        camisa: p.nombre, zona: 'sin rellenar', anterior: anterior.nombre, nuevo: nuevo.nombre, mancha: redondear(pctSin),
        resultado: pctSin <= MAX_SIN_RELLENAR ? 'OK' : 'FALLA', nota: `${sinRellenar} px de tela sin pintar`,
      });
    }

    for (const [indice, nombreZona] of ZONAS.entries()) {
      const z = indice + 1;
      const capa = capaDe(nombreZona);
      const color = capa ? colorDeCapa(capa, nuevo.hex) : null;
      let total = 0;

      if (!color) {
        /* Zona conservada: igual a la foto; en detalles, sin tela del tono base */
        let alterados = 0;
        const parecida = new Uint8Array(n);
        for (let i = 0; i < n; i++) {
          if (zona[i] !== z || esBorde[i]) continue;
          const k = i * 4;
          if (foto[k + 3] < 8) continue;
          total++;
          if (Math.max(Math.abs(out[k] - foto[k]), Math.abs(out[k + 1] - foto[k + 1]), Math.abs(out[k + 2] - foto[k + 2])) > TOL_CONSERVADO) alterados++;
          // El borde de la silueta (2 px) mezcla la pieza con el fondo de la foto: no se juzga como tela base
          const x = i % ancho;
          const enBorde = [i - 2, i + 2, i - 2 * ancho, i + 2 * ancho].some(
            (j, d) => (d < 2 && Math.floor(j / ancho) !== Math.floor(i / ancho)) || j < 0 || j >= n || foto[j * 4 + 3] < 20,
          ) || x < 2;
          if (nombreZona === 'detalles' && !enBorde) {
            const l = luminancia(foto[k] / 255, foto[k + 1] / 255, foto[k + 2] / 255);
            if (dist(croma(foto[k], foto[k + 1], foto[k + 2]), base) < 0.03 && Math.abs(l - luzBase) < tolLuz) parecida[i] = 1;
          }
        }
        if (!total) continue;
        const telaBase = pixelesEnGrupos(parecida, ancho, MIN_GRUPO);
        const pct = (100 * Math.max(alterados, telaBase)) / total;
        for (const anterior of estados) {
          if (anterior === nuevo) continue;
          filas.push({
            camisa: p.nombre, zona: nombreZona, anterior: anterior.nombre, nuevo: nuevo.nombre, mancha: redondear(pct),
            resultado: pct <= MAX_MANCHA ? 'OK' : 'FALLA',
            nota: telaBase > alterados ? 'tela del tono base sin pintar' : alterados ? 'detalle alterado' : 'conserva su color',
          });
        }
        continue;
      }

      /* Zona pintada: cada píxel debe tener el tono del color objetivo */
      const objetivo = croma(...aRgb(color));
      const manchas = new Map<string, number>(estados.map((e) => [e.nombre, 0]));
      const anteriores = estados
        .filter((e) => e !== nuevo)
        .map((e) => ({ nombre: e.nombre, croma: e === ORIGINAL ? null : croma(...aRgb(colorDeCapa(capa!, e.hex) ?? e.hex)) }));
      const sumaR: number[] = [];
      const sumaG: number[] = [];
      for (let i = 0; i < n; i++) {
        if (zona[i] !== z) continue;
        const k = i * 4;
        if (foto[k + 3] < 8) continue;
        total++;
        if (out[k] + out[k + 1] + out[k + 2] < 24) continue; // casi negro: la cromaticidad no es fiable
        /* Banda de antialias junto al borde de la zona: mezcla a propósito con la pieza vecina (ver MARGEN_BORDE) */
        if (MARGEN_BORDE > 0) {
          const x = i % ancho;
          const m = MARGEN_BORDE;
          if (x < m || x >= ancho - m || i < m * ancho || i >= n - m * ancho || zona[i - m] !== z || zona[i + m] !== z || zona[i - m * ancho] !== z || zona[i + m * ancho] !== z) continue;
        }
        const c = croma(out[k], out[k + 1], out[k + 2]);
        if (i % 5 === 0) {
          sumaR.push(c[0]);
          sumaG.push(c[1]);
        }
        const dObjetivo = dist(c, objetivo);
        if (dObjetivo <= TOLERANCIA) continue;
        for (const a of anteriores) {
          const ca = a.croma ?? croma(foto[k], foto[k + 1], foto[k + 2]);
          if (dist(c, ca) < dObjetivo) {
            manchas.set(a.nombre, (manchas.get(a.nombre) ?? 0) + 1);
            // Para depurar desde la consola: dónde cae cada mancha (verificarColores.manchasVistas)
            if (manchasVistas.length < 400) manchasVistas.push({ camisa: p.slug, zona: nombreZona, anterior: a.nombre, nuevo: nuevo.nombre, x: i % ancho, y: Math.floor(i / ancho) });
          }
        }
      }
      if (!total) continue;
      if (sumaR.length) medianaZona[nombreZona] = [mediana(sumaR), mediana(sumaG)];
      for (const a of anteriores) {
        const pct = (100 * (manchas.get(a.nombre) ?? 0)) / total;
        filas.push({
          camisa: p.nombre, zona: nombreZona, anterior: a.nombre, nuevo: nuevo.nombre, mancha: redondear(pct),
          resultado: pct <= MAX_MANCHA ? 'OK' : 'FALLA',
        });
      }
    }

    /* Logos: sin halo del color viejo y legibles sobre el color nuevo */
    const L = luz.logos;
    let tinta = 0;
    let ilegible = 0;
    let filo = 0;
    let halo = 0;
    for (let j = 0; j < L.idx.length; j++) {
      const capaTela = capaDe(ZONAS[L.vecina[j] - 1]);
      const colorTela = capaTela ? colorDeCapa(capaTela, nuevo.hex) : null;
      if (!colorTela) continue;
      const B = aRgb(colorTela);
      const k = L.idx[j] * 4;
      const o = [out[k], out[k + 1], out[k + 2]];
      if (L.alfa[j] >= 0.9 && !L.parche[j]) {
        tinta++;
        if (contraste(luzRelativa(o), luzRelativa(B)) < LEGIBLE) ilegible++;
      } else if (L.alfa[j] < 0.5) {
        // Filo del logo: la mezcla tinta + tela nueva, no tinta + tela vieja (con la misma proporción de tinta)
        const F = [L.telaVieja[j * 3], L.telaVieja[j * 3 + 1], L.telaVieja[j * 3 + 2]];
        const d = (a: number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        if (d(F, B) < 60) continue;
        const a = L.fino[j] ? Math.min(1, L.alfa[j] * GROSOR_TRAZO_FINO) : L.alfa[j]; // la proporción con que se pintó
        const t = [L.tinta[j * 3], L.tinta[j * 3 + 1], L.tinta[j * 3 + 2]];
        const I = L.parche[j] ? t : tintaLegible(t, B, L.fino[j] === 1); // la tinta que se pintó (ajustada si no contrastaba)
        const mezcla = (T: readonly number[]) => [0, 1, 2].map((c) => a * I[c] + (1 - a) * T[c]);
        filo++;
        if (d(o, mezcla(F)) < d(o, mezcla(B))) halo++;
      }
    }
    if (tinta || filo) {
      const pctIlegible = tinta ? (100 * ilegible) / tinta : 0;
      const pctHalo = filo ? (100 * halo) / filo : 0;
      const ok = pctIlegible <= MAX_ILEGIBLE && pctHalo <= MAX_HALO;
      for (const anterior of estados) {
        if (anterior === nuevo) continue;
        filas.push({
          camisa: p.nombre, zona: 'logos legibles', anterior: anterior.nombre, nuevo: nuevo.nombre,
          mancha: redondear(Math.max(pctIlegible, pctHalo)), resultado: ok ? 'OK' : 'FALLA',
          nota: `tinta ilegible ${redondear(pctIlegible)} %, halo del color viejo ${redondear(pctHalo)} %`,
        });
      }
    }

    /* Mangas: mismo tono que el cuerpo (salvo si su capa lleva un color propio, como el relleno de la B y la S de Albein) */
    const mc = medianaZona.mangas;
    const cc = medianaZona.cuerpo;
    const mangasSigueAlCuerpo = p.capas?.find((c) => c.zona === 'mangas')?.colorPorVariante === 'variante';
    if (mangasSigueAlCuerpo && mc && cc && dist(mc, cc) > 0.02) {
      for (const f of filas) {
        if (f.zona === 'mangas' && f.nuevo === nuevo.nombre) {
          f.resultado = 'FALLA';
          f.nota = `tono distinto al cuerpo (${redondear(dist(mc, cc))})`;
        }
      }
    }
  }
  return filas;
}

/** Revisa las 17 camisas. Devuelve todas las filas y un resumen por camisa y zona. */
export async function verificarPixeles(slugs?: string[]) {
  const filas: FilaReporte[] = [];
  for (const p of PRODUCTOS) {
    if (!p.recorte || (slugs && !slugs.includes(p.slug))) continue;
    filas.push(...(await verificarCamisa(p)));
  }
  const resumen = new Map<string, { camisa: string; zona: string; pares: number; ok: number; maxMancha: number; notas: Set<string> }>();
  for (const f of filas) {
    const clave = `${f.camisa}|${f.zona}`;
    const r = resumen.get(clave) ?? { camisa: f.camisa, zona: f.zona, pares: 0, ok: 0, maxMancha: 0, notas: new Set<string>() };
    r.pares++;
    if (f.resultado === 'OK') r.ok++;
    r.maxMancha = Math.max(r.maxMancha, f.mancha);
    if (f.nota && f.resultado === 'FALLA') r.notas.add(f.nota);
    resumen.set(clave, r);
  }
  return {
    filas,
    fallas: filas.filter((f) => f.resultado === 'FALLA'),
    resumen: [...resumen.values()].map((r) => ({ ...r, notas: [...r.notas].join('; ') })),
  };
}

/** sRGB (0-255) → CIELAB (D65). */
function aLab(r: number, g: number, b: number): [number, number, number] {
  const lin = (c: number) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const [R, G, B] = [lin(r), lin(g), lin(b)];
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const fx = f((0.4124564 * R + 0.3575761 * G + 0.1804375 * B) / 0.95047);
  const fy = f(0.2126729 * R + 0.7151522 * G + 0.072175 * B);
  const fz = f((0.0193339 * R + 0.119192 * G + 0.9503041 * B) / 1.08883);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** ΔE*ab (CIE76) entre dos colores sRGB. */
function deltaE(a: readonly [number, number, number], b: readonly [number, number, number]): number {
  const [l1, a1, b1] = aLab(...a);
  const [l2, a2, b2] = aLab(...b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

/** ΔE máximo del color plano de una zona pintada frente a su HEX objetivo. */
const MAX_DELTA_E = 3;
/** Cobertura mínima de la silueta (% de píxeles visibles con zona). */
const MIN_COBERTURA = 99.9;

export interface FilaAuditoria {
  camisa: string;
  zona: Zona | 'silueta';
  nuevo: string;
  /** ΔE del color plano (mediana de la zona) frente al HEX; null en zonas conservadas. */
  deltaE: number | null;
  /** % de píxeles visibles de la prenda que tienen zona (solo en la fila 'silueta'). */
  cobertura: number | null;
  /** Peor % de manchas de cualquier color anterior (o del original). */
  manchas: number;
  /** Píxeles visibles (alfa ≥ 128) sin zona: contorno de la máscara por dentro de la silueta (solo 'silueta'). */
  bordeSinCubrir: number | null;
  resultado: 'OK' | 'FALLA';
  nota: string;
}

/**
 * Auditoría completa por camisa, zona y color nuevo (todos los orígenes a la vez: se toma el peor):
 * ΔE del color plano frente al HEX, cobertura de la silueta, contorno de la máscara frente al de la foto y manchas.
 */
export async function auditoriaCompleta(slugs?: string[]): Promise<{ filas: FilaAuditoria[]; fallas: FilaAuditoria[] }> {
  const filas: FilaAuditoria[] = [];
  for (const p of PRODUCTOS) {
    if (!p.recorte || (slugs && !slugs.includes(p.slug))) continue;
    const capas = p.capas ?? [];
    const luz = await medirLuzDe(p.recorte);
    if (!luz) throw new Error(`${p.slug}: no se pudo leer el recorte o el mapa`);
    const { ancho, alto, foto, zona } = luz;
    const n = ancho * alto;
    const detalle = await verificarCamisa(p);
    const peorMancha = new Map<string, { m: number; nota: string }>();
    for (const f of detalle) {
      const k = `${f.zona}|${f.nuevo}`;
      const prev = peorMancha.get(k);
      if (!prev || f.mancha > prev.m || (f.resultado === 'FALLA' && f.nota)) peorMancha.set(k, { m: f.mancha, nota: f.resultado === 'FALLA' ? f.nota ?? '' : prev?.nota ?? '' });
    }

    /* Contorno: píxeles bien visibles de la foto que la máscara dejó fuera */
    let visibles = 0;
    let cubiertos = 0;
    let sinCubrir = 0;
    for (let i = 0; i < n; i++) {
      const a = foto[i * 4 + 3];
      if (a === 0) continue;
      visibles++;
      if (zona[i] !== 0) cubiertos++;
      else if (a >= 128) sinCubrir++;
    }
    const cobertura = (100 * cubiertos) / visibles;

    for (const nuevo of p.colores) {
      const out = await pixelesDe(await colorearPrenda(p.recorte, nuevo.hex, capas), luz, nuevo.hex, capas);
      filas.push({
        camisa: p.nombre, zona: 'silueta', nuevo: nuevo.nombre, deltaE: null, cobertura: redondear(cobertura),
        manchas: 0, bordeSinCubrir: sinCubrir,
        resultado: cobertura >= MIN_COBERTURA && sinCubrir === 0 ? 'OK' : 'FALLA',
        nota: 'cobertura de la silueta y contorno de la máscara',
      });
      for (const [indice, nombreZona] of ZONAS.entries()) {
        const capa = capas.find((c) => c.zona === nombreZona);
        const color = capa ? colorDeCapa(capa, nuevo.hex) : null;
        if (!color) continue;
        const z = indice + 1;
        const canales: number[][] = [[], [], []];
        /* Área plana: píxeles a 3 px o más del borde de su zona (el borde mezcla a propósito con la pieza vecina) */
        const R = 3;
        const dMed: number[] = [];
        const mMed: number[] = [];
        const vMed: number[] = [];
        for (let i = R * ancho; i < n - R * ancho; i++) {
          if (zona[i] !== z || foto[i * 4 + 3] < 128) continue;
          const x = i % ancho;
          if (x < R || x >= ancho - R) continue;
          if (zona[i - R] !== z || zona[i + R] !== z || zona[i - R * ancho] !== z || zona[i + R * ancho] !== z) continue;
          for (let c = 0; c < 3; c++) canales[c].push(out[i * 4 + c]);
          dMed.push(luz.delta[i]);
          mMed.push(luz.media[i]);
          vMed.push(luz.volumenTela[i]);
        }
        if (canales[0].length < 60) continue; // zona sin área plana (tiras angostas): no hay color plano que medir
        const plano: [number, number, number] = [mediana(canales[0]), mediana(canales[1]), mediana(canales[2])];
        /* Una capa plana sigue la luz de la tela de alrededor (volumenTela), no el HEX exacto: se compara con HEX × esa luz */
        const hex = aRgb(color);
        const tope = Math.min(1.3, 255 / Math.max(...hex, 1));
        const v = capa?.plana ? Math.min(tope, mediana(vMed)) : 1;
        const objetivo = hex.map((c) => Math.round(c * v)) as [number, number, number];
        const dE = deltaE(plano, objetivo);
        const peor = peorMancha.get(`${nombreZona}|${nuevo.nombre}`) ?? { m: 0, nota: '' };
        const ok = dE <= MAX_DELTA_E && peor.m <= MAX_MANCHA;
        filas.push({
          camisa: p.nombre, zona: nombreZona, nuevo: nuevo.nombre, deltaE: redondear(dE), cobertura: null,
          manchas: peor.m, bordeSinCubrir: null, resultado: ok ? 'OK' : 'FALLA',
          nota: dE > MAX_DELTA_E ? `color plano rgb(${plano.join(',')}) vs ${color}${capa?.plana ? ` × luz ${redondear(v)}` : ''}, ΔE ${redondear(dE)}, delta ${redondear(mediana(dMed))}, media ${redondear(mediana(mMed))}` : peor.m > MAX_MANCHA ? peor.nota || 'manchas' : '',
        });
      }
    }
  }
  return { filas, fallas: filas.filter((f) => f.resultado === 'FALLA') };
}

/** Mediana de una lista de números. */
function mediana(v: number[]): number {
  v.sort((a, b) => a - b);
  return v[Math.floor(v.length / 2)] ?? 0;
}

const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** En la página de producto abierta: todos los pares de colores con los botones reales, en ambos sentidos. */
export async function verificarTransiciones(): Promise<FilaReporte[]> {
  const slug = location.pathname.split('/').pop();
  const p = PRODUCTOS.find((x) => x.slug === slug);
  if (!p?.recorte) throw new Error('Abre la página de una camisa con recorte');
  const capas = p.capas ?? [];
  const host = document.querySelector('.escena app-prenda-recortada');
  const atras = host?.querySelector<HTMLImageElement>('img.atras');
  const frente = host?.querySelector<HTMLImageElement>('img.frente');
  if (!atras || !frente) throw new Error('No encontré las capas de la prenda');
  const boton = (nombre: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('button.color')].find((b) => b.textContent?.trim() === nombre);
  const activo = () => document.querySelector<HTMLButtonElement>('button.color.activo')?.textContent?.trim() ?? 'Original';

  let fundidoIncompleto = 0;
  const vigilar = () => {
    if (frente.getAttribute('src') && getComputedStyle(frente).opacity !== '0' && !(frente.complete && frente.naturalWidth)) fundidoIncompleto++;
  };
  const ir = async (destino: ColorProducto): Promise<boolean> => {
    if (activo() !== destino.nombre) {
      const b = destino === ORIGINAL ? boton(activo()) : boton(destino.nombre);
      b?.click();
    }
    const esperado = destino === ORIGINAL ? p.recorte! : await colorearPrenda(p.recorte!, destino.hex, capas);
    for (let t = 0; t < 60; t++) {
      vigilar();
      if (atras.getAttribute('src') === esperado && !frente.getAttribute('src')) return true;
      await esperar(50);
    }
    return false;
  };

  const estados = [ORIGINAL, ...p.colores];
  const filas: FilaReporte[] = [];
  for (const a of estados) {
    for (const b of estados) {
      if (a === b) continue;
      await ir(a);
      fundidoIncompleto = 0;
      const ok = await ir(b);
      filas.push({
        camisa: p.nombre, zona: 'silueta', anterior: a.nombre, nuevo: b.nombre, mancha: 0,
        resultado: ok && !fundidoIncompleto ? 'OK' : 'FALLA',
        nota: !ok ? 'la imagen final no es la variante nueva' : fundidoIncompleto ? 'fundido mostró imagen sin terminar' : 'transición limpia',
      });
    }
  }
  if (activo() !== 'Original') await ir(ORIGINAL);
  return filas;
}

/** Píxeles de piezas conservadas (detalles, 4) en grupos de ≤ MAX_ISLA px rodeados solo por zonas que se pintan. */
function islasConservadas(zona: Uint8Array, ancho: number, alto: number, pintadas: Set<number>): number {
  const n = ancho * alto;
  const visto = new Uint8Array(n);
  let total = 0;
  for (let s = 0; s < n; s++) {
    if (zona[s] !== 4 || visto[s]) continue;
    const grupo: number[] = [];
    const pila = [s];
    visto[s] = 1;
    let rodeada = true;
    while (pila.length) {
      const i = pila.pop()!;
      grupo.push(i);
      const x = i % ancho;
      const y = (i - x) / ancho;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= ancho || yy >= alto) {
            rodeada = false;
            continue;
          }
          const j = yy * ancho + xx;
          if (zona[j] === 4) {
            if (!visto[j]) {
              visto[j] = 1;
              pila.push(j);
            }
          } else if (!pintadas.has(zona[j])) rodeada = false;
        }
      }
    }
    if (rodeada && grupo.length <= MAX_ISLA) total += grupo.length;
  }
  return total;
}
