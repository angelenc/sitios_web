/**
 * Logos sobre la tela pintada: que no se ensucien con el color viejo y que se lean con cualquier color.
 *
 * Cada píxel de un logo en la foto es una mezcla de su tinta (hilo del bordado o estampado) con la tela de la foto:
 * píxel = alfa × tinta + (1 − alfa) × telaVieja + detalle (puntadas, brillo). Al pintar se cambia solo la parte de
 * tela por el color nuevo; el detalle se conserva. Así no queda el halo del color anterior en el contorno.
 *
 * Si la tinta pierde contraste con el color elegido (blanco sobre amarillo, cian sobre verde) se cambia su luz, no
 * su tono: es lo que haría el taller al elegir el hilo. Las insignias tipo parche (Payis, Stuk) traen su propio
 * fondo y contorno: no se les cambia el color.
 */

export interface LogosMedidos {
  idx: Uint32Array;
  /** Proporción de tinta en el píxel (0 tela, 1 tinta). */
  alfa: Float32Array;
  /** Tinta (RGB) junto a cada píxel. */
  tinta: Uint8Array;
  /** Tela de la foto bajo el logo (RGB, mediana del grupo). */
  telaVieja: Uint8Array;
  /** Zona de tela que rodea al logo: su color nuevo es el fondo. */
  vecina: Uint8Array;
  /** 1 si el logo es un parche con fondo propio (no se le cambia el contraste). */
  parche: Uint8Array;
  /** 1 si el logo es de trazo fino (letras bordadas pequeñas): se le pide el contraste de texto pequeño. */
  fino: Uint8Array;
  /** Grupo (logo) de cada píxel, para auditar el contraste por logo. */
  grupo: Uint16Array;
}

/** Contraste mínimo (WCAG) entre la tinta y la tela; por debajo se ajusta la luz de la tinta. */
export const CONTRASTE_MINIMO = 2.2;
/** Cuánto se refuerza la proporción de hilo en un logo de trazo fino al recomponerlo. */
export const GROSOR_TRAZO_FINO = 1.6;
/** Contraste mínimo y objetivo para logos de trazo fino (texto bordado pequeño). */
export const CONTRASTE_TEXTO_MINIMO = 3.5;
const CONTRASTE_TEXTO = 4.5;
/** Contraste al que se lleva una tinta ajustada. */
const CONTRASTE_OBJETIVO = 3;
/** Distancia (px) entre trazos que siguen siendo el mismo logo (letras de una palabra). */
const RADIO_GRUPO = 4;

const LOGO = 5;
const esTela = (z: number) => (z >= 1 && z <= 3) || z === 6;

export function medirLogos(
  foto: Uint8ClampedArray,
  zona: Uint8Array,
  esBoton: Uint8Array,
  ancho: number,
  alto: number,
): LogosMedidos {
  const n = ancho * alto;
  const esLogo = (i: number) => zona[i] === LOGO && !esBoton[i];
  const grupo = new Uint16Array(n);
  const idx: number[] = [];
  const alfa: number[] = [];
  const tinta: number[] = [];
  const telaVieja: number[] = [];
  const vecina: number[] = [];
  const parche: number[] = [];
  const fino: number[] = [];
  const grupoDe: number[] = [];
  const pila = new Int32Array(n);
  let g = 0;
  for (let s = 0; s < n; s++) {
    if (!esLogo(s) || grupo[s]) continue;
    g++;
    const miembros: number[] = [];
    let tope = 0;
    pila[tope++] = s;
    grupo[s] = g;
    let x0 = ancho, x1 = 0, y0 = alto, y1 = 0;
    while (tope) {
      const i = pila[--tope];
      miembros.push(i);
      const x = i % ancho;
      const y = (i - x) / ancho;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      for (let dy = -RADIO_GRUPO; dy <= RADIO_GRUPO; dy++) {
        for (let dx = -RADIO_GRUPO; dx <= RADIO_GRUPO; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= ancho || yy >= alto) continue;
          const j = yy * ancho + xx;
          if (esLogo(j) && !grupo[j]) {
            grupo[j] = g;
            pila[tope++] = j;
          }
        }
      }
    }
    /* Tela de la foto bajo el logo: mediana de la tela en su caja (incluye los huecos entre letras) */
    const muestras: number[][] = [[], [], []];
    const zonas = new Map<number, number>();
    for (let y = Math.max(0, y0 - 5); y <= Math.min(alto - 1, y1 + 5); y++) {
      for (let x = Math.max(0, x0 - 5); x <= Math.min(ancho - 1, x1 + 5); x++) {
        const i = y * ancho + x;
        if (!esTela(zona[i])) continue;
        for (let c = 0; c < 3; c++) muestras[c].push(foto[i * 4 + c]);
        zonas.set(zona[i], (zonas.get(zona[i]) ?? 0) + 1);
      }
    }
    if (muestras[0].length < 10) continue; // logo sobre una pieza conservada: queda como en la foto
    const F = muestras.map(mediana);
    const z = [...zonas].sort((a, b) => b[1] - a[1])[0][0];
    // Parche: relleno macizo, la mayoría de sus píxeles lejos de la tela (un texto bordado es casi todo filo)
    const interiores = miembros.filter((i) => !cercaDeTela(zona, i, ancho, alto, 2)).length;
    const esParche = miembros.length > 1500 && interiores / miembros.length > 0.4 ? 1 : 0;
    // Trazo fino: casi todo el logo es filo pegado a la tela (texto bordado pequeño)
    const esFino = !esParche && 1 - interiores / miembros.length > 0.85 ? 1 : 0;
    const paleta = tintasPuras(foto, miembros, F).map((T) => (esFino ? tintaExtrapolada(T, F) : T));
    for (const i of miembros) {
      // Un parche trae su propio fondo: solo su filo exterior (mezclado con la tela vieja) se recompone
      if (esParche && !cercaDeTela(zona, i, ancho, alto, 2)) continue;
      const k = i * 4;
      const p = [foto[k], foto[k + 1], foto[k + 2]];
      // La tinta de la paleta que mejor explica el píxel como mezcla con la tela (menor residuo)
      let I = p;
      let a = 1;
      let menor = Infinity;
      for (const T of paleta) {
        const d = [T[0] - F[0], T[1] - F[1], T[2] - F[2]];
        const dd = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
        if (dd < 25 * 25) continue;
        const t = Math.min(1, Math.max(0, ((p[0] - F[0]) * d[0] + (p[1] - F[1]) * d[1] + (p[2] - F[2]) * d[2]) / dd));
        const res = (p[0] - F[0] - t * d[0]) ** 2 + (p[1] - F[1] - t * d[1]) ** 2 + (p[2] - F[2] - t * d[2]) ** 2;
        if (res < menor) {
          menor = res;
          I = T;
          a = t;
        }
      }
      idx.push(i);
      alfa.push(a);
      tinta.push(I[0], I[1], I[2]);
      telaVieja.push(F[0], F[1], F[2]);
      vecina.push(z);
      parche.push(esParche);
      fino.push(esFino);
      grupoDe.push(g);
    }
  }
  return {
    idx: Uint32Array.from(idx),
    alfa: Float32Array.from(alfa),
    tinta: Uint8Array.from(tinta),
    telaVieja: Uint8Array.from(telaVieja),
    vecina: Uint8Array.from(vecina),
    parche: Uint8Array.from(parche),
    fino: Uint8Array.from(fino),
    grupo: Uint16Array.from(grupoDe),
  };
}

/**
 * Tintas puras de un logo: los píxeles más alejados de la tela (≥ 60 % de la distancia máxima), agrupados por color
 * en cubos de 16 niveles; hasta 8 tintas (un logo de dos o tres hilos, o un parche de varios colores).
 */
function tintasPuras(foto: Uint8ClampedArray, miembros: number[], F: number[]): number[][] {
  const dist = miembros.map((i) => {
    const k = i * 4;
    return (foto[k] - F[0]) ** 2 + (foto[k + 1] - F[1]) ** 2 + (foto[k + 2] - F[2]) ** 2;
  });
  const umbral = 0.36 * Math.max(...dist); // (0.6 de la distancia)²
  const cubos = new Map<number, number[]>();
  miembros.forEach((i, j) => {
    if (dist[j] < umbral) return;
    const k = i * 4;
    const clave = ((foto[k] >> 4) << 8) | ((foto[k + 1] >> 4) << 4) | (foto[k + 2] >> 4);
    const s = cubos.get(clave) ?? cubos.set(clave, [0, 0, 0, 0]).get(clave)!;
    s[0] += foto[k];
    s[1] += foto[k + 1];
    s[2] += foto[k + 2];
    s[3]++;
  });
  return [...cubos.values()]
    .filter((s) => s[3] >= 3)
    .sort((a, b) => b[3] - a[3])
    .slice(0, 8)
    .map((s) => [s[0] / s[3], s[1] / s[3], s[2] / s[3]]);
}

/**
 * En un trazo fino casi ningún píxel es hilo puro: todos mezclan hilo y tela, y la «tinta» medida queda a medio
 * camino (el blanco de «Center Toluca» salía rosa sobre el rojo). Se prolonga desde la tela en la misma dirección
 * hasta que un canal toca 0 o 255, con un tope de 1.6 veces la distancia medida.
 */
function tintaExtrapolada(T: number[], F: number[]): number[] {
  let k = 1.6;
  for (let c = 0; c < 3; c++) {
    const d = T[c] - F[c];
    if (d > 0) k = Math.min(k, (255 - F[c]) / d);
    else if (d < 0) k = Math.min(k, F[c] / -d);
  }
  return T.map((t, c) => F[c] + (t - F[c]) * Math.max(1, k));
}

function cercaDeTela(zona: Uint8Array, i: number, ancho: number, alto: number, radio: number): boolean {
  const x = i % ancho;
  const y = (i - x) / ancho;
  for (let dy = -radio; dy <= radio; dy++) {
    for (let dx = -radio; dx <= radio; dx++) {
      const xx = x + dx;
      const yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < ancho && yy < alto && esTela(zona[yy * ancho + xx])) return true;
    }
  }
  return false;
}

/** Recompone los logos sobre el color nuevo de su tela. `fondo(z)` = RGB de la zona pintada o null si no se pinta. */
export function pintarLogos(
  logos: LogosMedidos,
  foto: Uint8ClampedArray,
  px: Uint8ClampedArray,
  fondo: (z: number) => readonly number[] | null,
): void {
  const ajustada = new Map<string, readonly number[]>();
  for (let j = 0; j < logos.idx.length; j++) {
    const B = fondo(logos.vecina[j]);
    if (!B) continue;
    const k = logos.idx[j] * 4;
    const a = logos.alfa[j];
    const I = [logos.tinta[j * 3], logos.tinta[j * 3 + 1], logos.tinta[j * 3 + 2]];
    let I2: readonly number[] = I;
    if (!logos.parche[j]) {
      const fino = logos.fino[j] === 1;
      const clave = `${I}|${B[0]},${B[1]},${B[2]}|${fino}`;
      I2 = ajustada.get(clave) ?? ajustada.set(clave, tintaLegible(I, B, fino)).get(clave)!;
    }
    // Trazo fino: con la tinta llevada a su color puro cada píxel queda «mitad hilo, mitad tela» y el texto se
    // diluye sobre el color nuevo; se le da más cuerpo al hilo
    const a2 = logos.fino[j] ? Math.min(1, a * GROSOR_TRAZO_FINO) : a;
    for (let c = 0; c < 3; c++) {
      const F = logos.telaVieja[j * 3 + c];
      const detalle = foto[k + c] - (a * I[c] + (1 - a) * F); // puntadas y brillo propios del bordado
      px[k + c] = a2 * I2[c] + (1 - a2) * B[c] + detalle;
    }
  }
}

/** La tinta con la luz cambiada lo justo para leerse sobre `fondo` (mismo tono). Sin cambio si ya contrasta. */
export function tintaLegible(tinta: readonly number[], fondo: readonly number[], fino = false): readonly number[] {
  const Li = luzRelativa(tinta);
  const Lf = luzRelativa(fondo);
  // Texto bordado pequeño: el contraste de texto pequeño (WCAG 4.5:1); con menos, las letras finas se pierden
  const minimo = fino ? CONTRASTE_TEXTO_MINIMO : CONTRASTE_MINIMO;
  const objetivo = fino ? CONTRASTE_TEXTO : CONTRASTE_OBJETIVO;
  if (contraste(Li, Lf) >= minimo) return tinta;
  const aclarar = objetivo * (Lf + 0.05) - 0.05;
  const oscurecer = (Lf + 0.05) / objetivo - 0.05;
  const opciones = [aclarar <= 1 ? aclarar : null, oscurecer >= 0 ? oscurecer : null].filter((v): v is number => v !== null);
  const Lt = opciones.length ? opciones.sort((p, q) => Math.abs(p - Li) - Math.abs(q - Li))[0] : Lf > 0.18 ? 0 : 1;
  const lin = tinta.map((c) => aLineal(c / 255));
  const nueva =
    Lt < Li
      ? lin.map((c) => c * (Li > 0 ? Lt / Li : 0))
      : lin.map((c) => c + (1 - c) * (Li < 1 ? (Lt - Li) / (1 - Li) : 0));
  return nueva.map((c) => Math.round(255 * aSrgb(Math.min(1, Math.max(0, c)))));
}

export function luzRelativa(rgb: readonly number[]): number {
  const [r, g, b] = rgb.map((c) => aLineal(c / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contraste(l1: number, l2: number): number {
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function aLineal(c: number): number {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function aSrgb(c: number): number {
  return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
}

function mediana(v: number[]): number {
  v.sort((a, b) => a - b);
  return v[v.length >> 1];
}
