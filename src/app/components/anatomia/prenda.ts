import { Parte } from './escena.tipos';

/**
 * La playera como sólidos de tela: cada pieza es una superficie con grosor. Las vecinas comparten las mismas curvas de borde
 * (hombro, costado, sisa, escote), así que armada no tiene huecos por ningún lado; lo comprueba prenda.spec.ts.
 * Patrón en px, 1 px = 1 mm más o menos (talla M); la profundidad va en unidades de la escena (500 px).
 */
export type V3 = [number, number, number];
export const PX = 1 / 500;
const EJE = 402;
/** Grosor de la tela: 1,2 mm. El dobladillo y el cuello van dobles. */
const GROSOR = 0.0024;

const tope = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mezcla = (a: number, b: number, t: number) => a + (b - a) * t;
const suave = (a: number, b: number, v: number) => {
  const t = tope((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
type Claves = readonly (readonly [number, number])[];
/** Curva que pasa por los valores [posición, valor] sin quiebres (Catmull-Rom). */
const curva = (c: Claves, x: number): number => {
  const n = c.length - 1;
  if (x <= c[0][0]) return c[0][1];
  if (x >= c[n][0]) return c[n][1];
  let i = 0;
  while (x > c[i + 1][0]) i++;
  const pend = (k: number) =>
    k <= 0 ? (c[1][1] - c[0][1]) / (c[1][0] - c[0][0]) : k >= n ? (c[n][1] - c[n - 1][1]) / (c[n][0] - c[n - 1][0]) : (c[k + 1][1] - c[k - 1][1]) / (c[k + 1][0] - c[k - 1][0]);
  const h = c[i + 1][0] - c[i][0];
  const t = (x - c[i][0]) / h;
  const [t2, t3] = [t * t, t * t * t];
  return (2 * t3 - 3 * t2 + 1) * c[i][1] + (t3 - 2 * t2 + t) * h * pend(i) + (3 * t2 - 2 * t3) * c[i + 1][1] + (t3 - t2) * h * pend(i + 1);
};
const punto = (dx: number, y: number, z: number): V3 => [(EJE - 400 + dx) * PX, (505 - y) * PX, z];

/* ---------- medidas (px) ---------- */
export const MEDIDAS = { hombros: 440, cuello: 172, largo: 704, manga: 215, boca: 109, resorte: 23 };
const CUELLO = MEDIDAS.cuello / 2;
const HOMBRO = MEDIDAS.hombros / 2;
/** Punto del cuello sobre el hombro, caída del hombro, y altura de la axila. */
const ALTO = 150;
const CAIDA = 0.34;
const PUNTA = ALTO + (HOMBRO - CUELLO) * CAIDA;
export const AXILA = 405;
const COSTADO = 846;

/* ---------- torso ---------- */

const CADERA: Claves = [
  [AXILA, 211],
  [560, 209],
  [700, 210],
  [890, 217],
];
/** Medio ancho del torso a cada altura: sisa arriba, costado abajo. */
export const medioAncho = (y: number): number => {
  if (y <= PUNTA) return HOMBRO;
  if (y > AXILA) return curva(CADERA, y);
  const q = (y - PUNTA) / (AXILA - PUNTA);
  return HOMBRO - 9 * q - 13 * Math.sin(Math.PI * q);
};
const arco = (dx: number) => Math.sqrt(Math.max(0, 1 - (dx / CUELLO) ** 2));
const linea = (dx: number) => ALTO + Math.max(0, Math.abs(dx) - CUELLO) * CAIDA;
/** Costura del hombro y, en el cuello, el escote: baja delante y casi recto detrás. */
export const borde = (dx: number, delante: boolean) => linea(dx) + (delante ? 62 : 14) * arco(dx);

/** Caída de la tela: pliegues largos que nacen en el pecho y, en las axilas, la tensión de la sisa. */
const pliegues = (u: number, y: number, delante: boolean): number => {
  const libre = 1 - u ** 8;
  const f = delante ? 0.4 : 1.9;
  const cae = mezcla(0.003, 0.036, suave(delante ? 330 : 260, 850, y)) * libre;
  const tubos =
    0.46 * Math.sin(6.283 * (1.3 * u + 0.1 * Math.sin(y / 126 + f)) + f) +
    0.32 * Math.sin(6.283 * (2.35 * u - 0.09 * Math.sin(y / 88 + 2)) + 2.1 * f + 0.8) +
    0.2 * Math.sin(6.283 * (0.7 * u + y / 860) + 3 * f);
  const suelta = 0.0115 * Math.sin(u * 5 + y / 79 + f) * Math.sin(y / 137 - u * 2.2 + 1.1) * suave(230, 420, y) * libre;
  const d = Math.hypot((1 - Math.abs(u)) * 210, (y - AXILA - 8) * 0.8);
  const tira = 0.017 * Math.sin((1 - Math.abs(u)) * 17 - (y - AXILA) * 0.034) * Math.exp(-((d / 125) ** 2)) * suave(0, 0.12, 1 - Math.abs(u));
  return cae * tubos + suelta + tira;
};

const FRENTE: Claves = [
  [150, 0.165],
  [215, 0.19],
  [330, 0.236],
  [470, 0.236],
  [650, 0.214],
  [890, 0.232],
];
const ATRAS: Claves = [
  [150, 0.15],
  [215, 0.19],
  [320, 0.226],
  [470, 0.206],
  [640, 0.186],
  [890, 0.214],
];

/** Superficie del torso: `u` de -1 a 1 entre costuras y altura `y`. Delante y detrás coinciden en hombros y costados. */
export function torso(u: number, y: number, delante: boolean): V3 {
  const dx = u * medioAncho(y);
  const q = tope((y - PUNTA) / (AXILA - PUNTA));
  const sisa = (delante ? 0.118 : 0.112) * 2 * Math.sqrt(q * (1 - q));
  const perfil = Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 2.3));
  const cierra = Math.sqrt(tope((y - linea(dx) + (delante ? 14 : 45) * arco(dx) ** 3) / (delante ? 85 : 66)));
  const z = (sisa * Math.abs(u) ** 9 + curva(delante ? FRENTE : ATRAS, y) * perfil + pliegues(u, y, delante)) * cierra;
  return punto(dx, y, delante ? z : -z);
}
/** Punto del frente en px del patrón, con la tela por debajo: para bordar. */
export const enFrente = (x: number, y: number): V3 => torso((x - EJE) / medioAncho(y), y, true);
const enTorso = (dx: number, y: number, delante: boolean): V3 => torso(tope(dx / medioAncho(y), -1, 1), y, delante);

/** Reparte las columnas más juntas hacia las costuras, con una justo donde el cuello toca el hombro. */
const columna = (w: number, n: number): number => {
  const de = (i: number) => Math.sin(((i / n) * 2 - 1) * (Math.PI / 2));
  const i = Math.round(w * n);
  const u = de(i);
  const cruce = CUELLO / HOMBRO;
  const cerca = Math.abs(Math.abs(u) - cruce);
  return cerca <= Math.abs(Math.abs(de(i - 1)) - cruce) && cerca <= Math.abs(Math.abs(de(i + 1)) - cruce) ? Math.sign(u) * cruce : u;
};
const NT = 60;
/** Ruedo casi recto, apenas más largo detrás. */
export const ruedo = (u: number, delante: boolean) => COSTADO + (delante ? 8 : 13) * (1 - Math.abs(u) ** 2.3);

/** Frente o espalda, de una sola pieza: del escote y los hombros al ruedo. */
const pano =
  (delante: boolean) =>
  (w: number, v: number): V3 => {
    const u = columna(w, NT);
    const dx = u * HOMBRO;
    // la curva del escote se desvanece pronto: más abajo las filas van rectas
    return torso(u, mezcla(linea(dx), ruedo(u, delante), v) + (borde(dx, delante) - linea(dx)) * (1 - v) ** 8, delante);
  };

/* ---------- mangas ---------- */

/** Contorno de la manga corta visto de frente, del hombro y la axila a la boca: [avance, dx] y [avance, y]. */
const FUERA_X: Claves = [
  [0, 220],
  [0.3, 258],
  [0.6, 297],
  [1, 338],
];
const FUERA_Y: Claves = [
  [0, PUNTA],
  [0.3, 238],
  [0.6, 299],
  [1, 386],
];
const DENTRO_X: Claves = [
  [0, 211],
  [0.3, 219],
  [0.6, 229],
  [1, 243],
];
const DENTRO_Y: Claves = [
  [0, AXILA],
  [0.3, 413],
  [0.6, 424],
  [1, 440],
];
const FONDO: Claves = [
  [0, 0.118],
  [0.4, 0.13],
  [1, 0.122],
];

/** Anillo de la manga: 0 en lo alto del hombro, delante hasta la axila y de vuelta por detrás. En s = 0 es la sisa del torso. */
export function manga(lado: 1 | -1, vuelta: number, s: number): V3 {
  const a = vuelta * 2 * Math.PI;
  const [c, z] = [Math.cos(a), Math.sin(a)];
  // ondas que bajan del hombro y se abren en la boca
  const infla = 1 + 0.075 * Math.sin(2 * a + s * 5 + 0.6) * suave(0.2, 0.7, s) + 0.05 * Math.sin(3 * a - s * 7) * suave(0.25, 0.8, s);
  const [fx, fy, dx, dy] = [curva(FUERA_X, s), curva(FUERA_Y, s), curva(DENTRO_X, s), curva(DENTRO_Y, s)];
  // hacia el cuerpo la arruga no empuja: así la manga no lo atraviesa
  const lateral = c < 0 ? c * Math.min(1, infla) : c * infla;
  const p = punto(lado * ((fx + dx) / 2 + ((fx - dx) / 2) * lateral), (fy + dy) / 2 + ((fy - dy) / 2) * lateral, z * curva(FONDO, s) * infla);
  const k = suave(0, 0.4, s);
  if (k >= 1) return p;
  const nace = torso(lado, mezcla(PUNTA, AXILA, (1 - c) / 2), a <= Math.PI);
  return [0, 1, 2].map((i) => mezcla(nace[i], p[i], k)) as V3;
}

/* ---------- cuello redondo ---------- */

const grados = (a: number) => (Math.min(a, 2 * Math.PI - a) * 180) / Math.PI;
/** Costura del escote: 0 al centro del frente, y da la vuelta completa. */
export const escote = (w: number): V3 => {
  const a = w * 2 * Math.PI;
  const delante = Math.cos(a) >= 0;
  const dx = CUELLO * Math.sin(a);
  return enTorso(dx, borde(dx, delante), delante);
};
const ALTO_CUELLO: Claves = [
  [0, MEDIDAS.resorte],
  [60, 19],
  [90, 11],
  [120, 17],
  [180, MEDIDAS.resorte - 2],
];
/** Cuello acanalado: una banda que nace en la costura y se cierra hacia el cuello. */
const banda = (w: number, v: number): V3 => {
  const a = w * 2 * Math.PI;
  const n = escote(w);
  const mete = 1.012 - 0.15 * v + 0.035 * Math.sin(Math.PI * v);
  return [(n[0] - 2 * PX) * mete + 2 * PX, n[1] + (curva(ALTO_CUELLO, grados(a)) * v - 2 * (1 - v)) * PX, n[2] * mete + Math.cos(a) * 0.002];
};
/** Cinta que tapa la costura por dentro, de hombro a hombro. */
const cinta = (w: number, v: number): V3 => {
  const dx = CUELLO * 0.9 * Math.cos(Math.PI * w);
  const p = enTorso(dx, borde(dx, false) + 1 + 12 * v, false);
  return [p[0], p[1], p[2] + 0.0055];
};

/* ---------- de superficie a sólido ---------- */

/** Posición (3), normal (3), tela en px (2), distancia a la costura en px, hondura (0 a 1) y cara (1 fuera, 0 dentro). */
export const POR_VERTICE = 11;
export interface Malla {
  datos: Float32Array;
  indices: Uint16Array;
}
interface Hechura {
  nu: number;
  nv: number;
  /** El último borde es el primero: mangas y cuello. */
  cierra?: boolean;
  /** -1 si la superficie queda del revés. */
  sentido?: 1 | -1;
  grosor?: number;
  /** Bordes con pespunte, en orden: principio y fin de u, principio y fin de v. */
  pespunte?: readonly [boolean, boolean, boolean, boolean];
  /** Hilo del tejido a lo largo de la prenda y no del borde: el torso lo comparte entre piezas. */
  alHilo?: boolean;
  /** Alto del dobladillo al final de v, en px. */
  dobladillo?: number;
}
const resta = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cruz = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const largo = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const unidad = (a: V3, si: V3 = [0, 0, 1]): V3 => {
  const l = largo(a);
  return l > 1e-9 ? [a[0] / l, a[1] / l, a[2] / l] : si;
};

/** Cose una superficie por fuera, por dentro y por todo el canto: sale un sólido cerrado. */
export function solido(f: (u: number, v: number) => V3, h: Hechura): Malla {
  const { nu, nv, cierra = false, sentido = 1, grosor = GROSOR, pespunte = [false, false, false, false], dobladillo = 0, alHilo = false } = h;
  const ancho = nu + 1;
  const P: V3[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(cierra && i === nu ? 0 : i / nu, j / nv));
  const en = (i: number, j: number) => P[j * ancho + i];
  const N = P.map((_, k): V3 => {
    const [i, j] = [k % ancho, Math.floor(k / ancho)];
    const [i0, i1] = cierra ? [i === 0 ? nu - 1 : i - 1, i === nu ? 1 : i + 1] : [Math.max(0, i - 1), Math.min(nu, i + 1)];
    const n = unidad(cruz(resta(en(i1, j), en(i0, j)), resta(en(i, Math.max(0, j - 1)), en(i, Math.min(nv, j + 1)))));
    return [n[0] * sentido, n[1] * sentido, n[2] * sentido];
  });
  // medidas sobre la tela, para que el tejido no se estire en los costados; al hilo, lo que un borde suba no cuenta
  const paso = (d: V3) => (alHilo ? Math.hypot(d[0], d[2]) : largo(d));
  const U = new Float32Array(P.length);
  const V = new Float32Array(P.length);
  for (let j = 0; j <= nv; j++) for (let i = 1; i <= nu; i++) U[j * ancho + i] = U[j * ancho + i - 1] + paso(resta(en(i, j), en(i - 1, j))) / PX;
  for (let j = 1; j <= nv; j++) for (let i = 0; i <= nu; i++) V[j * ancho + i] = V[(j - 1) * ancho + i] + largo(resta(en(i, j), en(i, j - 1))) / PX;

  const datos: number[] = [];
  const indices: number[] = [];
  const gordo = (k: number) => {
    const falta = V[nv * ancho + (k % ancho)] - V[k];
    return grosor * (dobladillo && falta < dobladillo ? 2 : 1);
  };
  const costura = (k: number) => {
    const [i, j] = [k % ancho, Math.floor(k / ancho)];
    const finU = U[j * ancho + nu];
    const finV = V[nv * ancho + i];
    let d = 99;
    if (pespunte[0]) d = Math.min(d, U[k]);
    if (pespunte[1]) d = Math.min(d, finU - U[k]);
    if (pespunte[2]) d = Math.min(d, V[k]);
    if (pespunte[3]) d = Math.min(d, finV - V[k]);
    // el dobladillo lleva su pespunte arriba, no en la orilla
    if (dobladillo) d = Math.min(d, Math.abs(finV - V[k] - dobladillo) + 6);
    return d;
  };
  const pon = (k: number, dentro: boolean, n: V3) => {
    const g = gordo(k);
    const p = P[k];
    const b = dentro ? N[k].map((c) => -c * (g - grosor * 0.5)) : N[k].map((c) => c * grosor * 0.5);
    const centro = U[Math.floor(k / ancho) * ancho + nu] / 2;
    // el hueco de un pliegue queda en sombra: se mide contra el promedio de sus vecinos
    const [i, j] = [k % ancho, Math.floor(k / ancho)];
    const paso = Math.max(1, Math.round(nu / 14));
    const [a, c] = [en(tope(i - paso, 0, nu), j), en(tope(i + paso, 0, nu), j)];
    const hundido = N[k][0] * ((a[0] + c[0]) / 2 - p[0]) + N[k][1] * ((a[1] + c[1]) / 2 - p[1]) + N[k][2] * ((a[2] + c[2]) / 2 - p[2]);
    datos.push(p[0] + b[0], p[1] + b[1], p[2] + b[2], ...n, U[k] - centro, alHilo ? 505 - p[1] / PX : V[k], costura(k), tope(0.5 - hundido * 34), dentro ? 0 : 1);
    return datos.length / POR_VERTICE - 1;
  };
  const menos = (n: V3): V3 => [-n[0], -n[1], -n[2]];
  const fuera = P.map((_, k) => pon(k, false, N[k]));
  const dentro = P.map((_, k) => pon(k, true, menos(N[k])));
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const [a, b, c, d] = [j * ancho + i, j * ancho + i + 1, (j + 1) * ancho + i, (j + 1) * ancho + i + 1];
      indices.push(fuera[a], fuera[b], fuera[c], fuera[b], fuera[d], fuera[c], dentro[a], dentro[c], dentro[b], dentro[b], dentro[c], dentro[d]);
    }
  const canto = (ks: number[], hacia: (k: number) => V3) => {
    const pares = ks.map((k) => [pon(k, false, hacia(k)), pon(k, true, hacia(k))]);
    for (let i = 1; i < pares.length; i++) indices.push(pares[i - 1][0], pares[i][0], pares[i - 1][1], pares[i][0], pares[i][1], pares[i - 1][1]);
  };
  const filas = Array.from({ length: ancho }, (_, i) => i);
  canto(filas, (k) => unidad(resta(P[k], P[k + ancho])));
  canto(
    filas.map((i) => nv * ancho + i),
    (k) => unidad(resta(P[k], P[k - ancho])),
  );
  if (!cierra) {
    const cols = Array.from({ length: nv + 1 }, (_, j) => j * ancho);
    canto(cols, (k) => unidad(resta(P[k], P[k + 1])));
    canto(
      cols.map((k) => k + nu),
      (k) => unidad(resta(P[k], P[k - 1])),
    );
  }
  return { datos: new Float32Array(datos), indices: new Uint16Array(indices) };
}

/* ---------- piezas ---------- */

export type Tono = 'negro' | 'cielo';
export interface Pieza {
  parte: Parte;
  malla: Malla;
  tono: Tono;
  /** El cuello es de acanalado: firme y con canales. */
  firme: boolean;
  /** Piso en la pila al desarmar, hacia dónde se aparta (px) y cuánto se aplana. */
  piso: number;
  aparta: readonly [number, number];
  plano: number;
  /** Punto de la pieza al que llega la línea de su etiqueta. */
  ancla: V3;
}

/** Una función por pieza, para poder hacerlas de una en una sin detener la página. */
export function recetas(): (() => Pieza)[] {
  const base = { tono: 'negro', firme: false, aparta: [0, 0], plano: 0.55 } as const;
  const brazo = (lado: 1 | -1): Pieza => ({
    ...base,
    parte: 'mangas',
    malla: solido((w, s) => manga(lado, w, s), { nu: 56, nv: 30, cierra: true, sentido: lado === 1 ? -1 : 1, pespunte: [false, false, true, false], dobladillo: 14 }),
    piso: 3,
    aparta: [lado * 78, 6],
    plano: 0.25,
    ancla: manga(lado, 0.2, 0.62),
  });
  return [
    () => ({
      ...base,
      parte: 'espalda',
      malla: solido(pano(false), { alHilo: true, nu: NT, nv: 56, sentido: -1, pespunte: [true, true, true, false], dobladillo: 14 }),
      piso: 0,
      ancla: torso(-0.66, 790, false),
    }),
    () => ({ ...base, parte: 'cinta', tono: 'cielo', malla: solido(cinta, { nu: 48, nv: 2, pespunte: [false, false, true, true] }), piso: 2, plano: 0.1, ancla: cinta(0.5, 0.5) }),
    () => brazo(1),
    () => brazo(-1),
    () => ({
      ...base,
      parte: 'frente',
      malla: solido(pano(true), { alHilo: true, nu: NT, nv: 56, sentido: 1, pespunte: [true, true, true, false], dobladillo: 14 }),
      piso: 5.2,
      ancla: torso(-0.62, 600, true),
    }),
    () => ({ ...base, parte: 'cuello', firme: true, malla: solido(banda, { nu: 120, nv: 8, cierra: true, grosor: 0.0052 }), piso: 7.8, plano: 0.1, ancla: banda(0.94, 0.5) }),
  ];
}
export const crearPiezas = (): Pieza[] => recetas().map((hacer) => hacer());
