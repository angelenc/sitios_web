import { Escena, Estado, Parte } from './escena.tipos';
import { bordarMarca } from './puntadas';
import { POR_VERTICE, PX, Pieza, Tono, V3, enFrente, manga, recetas, torso } from './prenda';
import { respiro } from './respiro';
import * as S from './sombreadores';

type Mat = Float32Array;

/** Negro con algo de luz, para que se lean los pliegues, y el celeste de la marca en la cinta. */
const TONOS: Record<Tono, V3> = { negro: [0.15, 0.153, 0.166], cielo: [0.12, 0.68, 0.93] };
/** Número de cada tela en TELA_F, en el orden de TELAS. */
const EN_SOMBREADOR = [3, 1, 0, 2];
const hex = (c: number): V3 => [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
/** Fondo de cada capítulo, en el orden de LUGARES: centro y orilla. Colores vivos para que la prenda negra resalte. */
const FONDOS: readonly (readonly [V3, V3])[] = [
  [hex(0x9be3fb), hex(0x2fb0e3)],
  [hex(0xffdb70), hex(0xf9ad22)],
  [hex(0xffa58a), hex(0xf4653f)],
  [hex(0x9be3fb), hex(0x2fb0e3)],
  [hex(0x9be3fb), hex(0x2fb0e3)],
  [hex(0x9be3fb), hex(0x2fb0e3)],
  [hex(0x9be3fb), hex(0x2fb0e3)],
];

const PISO = 0.2;
/** Centro y medio ancho del bordado sobre el pecho, en px del patrón. */
const PECHO = [500, 330] as const;
const MEDIO_LOGO = 54;
/** Medio grueso del hilo de bordar, en unidades del bordado. */
const GRUESO = 0.0056;

const tope = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = (a: number, b: number, v: number) => {
  const t = tope((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const mezcla = (a: number, b: number, t: number) => a + (b - a) * t;

/* ---------- matrices ---------- */

const por = (a: Mat, b: Mat): Mat => {
  const m = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let f = 0; f < 4; f++) for (let k = 0; k < 4; k++) m[c * 4 + f] += a[k * 4 + f] * b[c * 4 + k];
  return m;
};
const girar = (inclinacion: number, giro: number, ladeo: number): Mat => {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(inclinacion), Math.sin(inclinacion), Math.cos(giro), Math.sin(giro), Math.cos(ladeo), Math.sin(ladeo)];
  const X = new Float32Array([1, 0, 0, 0, 0, cx, sx, 0, 0, -sx, cx, 0, 0, 0, 0, 1]);
  const Y = new Float32Array([cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, 0, 0, 0, 1]);
  const Z = new Float32Array([cz, sz, 0, 0, -sz, cz, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  return por(X, por(Y, Z));
};
const mover = (x: number, y: number, z: number): Mat => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
const TAN = Math.tan((13 * Math.PI) / 180);
const perspectiva = (aspecto: number, cerca: number, lejos: number): Mat =>
  new Float32Array([1 / (TAN * aspecto), 0, 0, 0, 0, 1 / TAN, 0, 0, 0, 0, (lejos + cerca) / (cerca - lejos), -1, 0, 0, (2 * lejos * cerca) / (cerca - lejos), 0]);
/** Aplica la traspuesta del giro: lleva una dirección o un punto de la cámara al espacio del objeto. */
const deshacer = (r: Mat, v: V3): V3 => [0, 1, 2].map((i) => r[i * 4] * v[0] + r[i * 4 + 1] * v[1] + r[i * 4 + 2] * v[2]) as V3;
const unidad = (v: V3): V3 => {
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** Encuadre: ángulos, a dónde mira y cuánto espacio debe caber a lo alto y a lo ancho. */
interface Toma {
  giro: number;
  inclinacion: number;
  ladeo: number;
  mira: V3;
  alto: number;
  ancho: number;
}
const entre = (a: Toma, b: Toma, t: number): Toma => {
  const alto = a.alto * (b.alto / a.alto) ** t;
  // el punto de mira avanza al ritmo del acercamiento: así el destino no se sale del cuadro
  const m = Math.abs(b.alto / a.alto - 1) < 0.2 ? t : (alto - a.alto) / (b.alto - a.alto);
  return {
    giro: mezcla(a.giro, b.giro, t),
    inclinacion: mezcla(a.inclinacion, b.inclinacion, t),
    ladeo: mezcla(a.ladeo, b.ladeo, t),
    mira: [0, 1, 2].map((i) => mezcla(a.mira[i], b.mira[i], m)) as V3,
    alto,
    ancho: a.ancho * (b.ancho / a.ancho) ** t,
  };
};
const foto = (x: number, y: number, z = 0): V3 => [(x - 400) * PX, (505 - y) * PX, z];
const ARMADA: Toma = { giro: -0.34, inclinacion: 0.05, ladeo: 0, mira: foto(402, 508), alto: 1.86, ancho: 1.66 };
const PILA: Toma = { giro: 0, inclinacion: -0.7, ladeo: 0.24, mira: foto(410, 500, 0.8), alto: 2.5, ancho: 2.05 };
const CUELLO: Toma = { giro: -0.26, inclinacion: 0.3, ladeo: 0.03, mira: foto(402, 186, 0.05), alto: 0.52, ancho: 0.6 };
const FINAL: Toma = { ...ARMADA, giro: -0.24, inclinacion: 0.04 };
const TELA_LEJOS: Toma = { giro: -0.2, inclinacion: -0.5, ladeo: 0.28, mira: [0, 0, 0], alto: 2.9, ancho: 2.9 };
const TELA_CERCA: Toma = { giro: -0.34, inclinacion: -0.66, ladeo: 0.42, mira: [0.03, 0.03, 0], alto: 0.27, ancho: 0.27 };
const MUESTRA: Toma = { giro: 0.2, inclinacion: -0.5, ladeo: 0.12, mira: [0, 0, 0], alto: 0.5, ancho: 0.5 };
const BASTIDOR: Toma = { giro: -0.2, inclinacion: -0.46, ladeo: 0.1, mira: [0, 0.06, 0], alto: 1.2, ancho: 2.05 };
/** La prenda vista tan de cerca, y con el mismo ángulo, que la tela ampliada entra sin salto. */
const ENTRADA: Toma = { ...TELA_LEJOS, mira: foto(PECHO[0], PECHO[1], 0.15), alto: 0.24, ancho: 0.24 };

/** Rechaza si no hay WebGL2: el apartado se queda entonces con la foto. */
export async function crearEscena(lienzo: HTMLCanvasElement, quieta: boolean, alDibujar: () => void): Promise<Escena> {
  const gl = lienzo.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('Sin WebGL2');

  /* ---------- programas ---------- */
  // Se piden todos de una vez y se compilan en paralelo; preguntar por uno antes de que termine congela la página (llegaron a ser 4,7 s)
  const enParalelo = gl.getExtension('KHR_parallel_shader_compile');
  const pedir = (v: string, f: string) => {
    const p = gl.createProgram();
    for (const [tipo, fuente] of [
      [gl.VERTEX_SHADER, v],
      [gl.FRAGMENT_SHADER, f],
    ] as const) {
      const s = gl.createShader(tipo)!;
      gl.shaderSource(s, fuente);
      gl.compileShader(s);
      gl.attachShader(p, s);
      gl.deleteShader(s);
    }
    gl.linkProgram(p);
    return p;
  };
  const programa = async (p: WebGLProgram) => {
    await respiro();
    while (enParalelo && !gl.isContextLost() && !gl.getProgramParameter(p, enParalelo.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 30));
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      const fallo =
        gl
          .getAttachedShaders(p)!
          .map((s) => gl.getShaderInfoLog(s))
          .join('\n') + gl.getProgramInfoLog(p);
      throw new Error(`No compiló la escena: ${fallo}`);
    }
    const lugares = new Map<string, WebGLUniformLocation | null>();
    const u = (n: string) => {
      if (!lugares.has(n)) lugares.set(n, gl.getUniformLocation(p, n));
      return lugares.get(n)!;
    };
    return {
      usar: () => gl.useProgram(p),
      n: (nombre: string, v: number) => gl.uniform1f(u(nombre), v),
      i: (nombre: string, v: number) => gl.uniform1i(u(nombre), v),
      v2: (nombre: string, a: number, b: number) => gl.uniform2f(u(nombre), a, b),
      v4: (nombre: string, v: V3, w: number) => gl.uniform4f(u(nombre), ...v, w),
      v3: (nombre: string, v: V3) => gl.uniform3f(u(nombre), ...v),
      m: (nombre: string, m: Mat) => gl.uniformMatrix4fv(u(nombre), false, m),
    };
  };
  const pedidos = [
    pedir(S.FONDO_V, S.FONDO_F),
    pedir(S.PIEZA_V, S.PIEZA_F),
    pedir(S.PIEZA_V, S.SOMBRA_F),
    pedir(S.TELA_V, S.TELA_F),
    pedir(S.PUNTADA_V, S.PUNTADA_F),
    pedir(S.TRAZO_V, S.TRAZO_F),
  ];
  // mientras compilan, la forma y las puntadas, pieza por pieza
  const piezas: Pieza[] = [];
  for (const hacer of recetas()) {
    await respiro();
    piezas.push(hacer());
  }
  const puntadas = await bordarMarca();
  type Programa = Awaited<ReturnType<typeof programa>>;
  const listos: Programa[] = [];
  for (const p of pedidos) listos.push(await programa(p));
  const [pFondo, pPieza, pSombra, pTela, pPuntada, pTrazo] = listos;

  /* ---------- mapa de sombras ---------- */
  const LADO = 1024;
  const profundidad = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, profundidad);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, LADO, LADO);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const cuarto = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, cuarto);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, profundidad, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);

  /* ---------- piezas: la malla se sube una vez; separarlas y ondearlas es cosa del sombreador ---------- */
  const mallas = piezas.map(({ malla }) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, malla.datos, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, malla.indices, gl.STATIC_DRAW);
    [
      [3, 0],
      [3, 12],
      [2, 24],
      [3, 32],
    ].forEach(([n, desde], i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, POR_VERTICE * 4, desde);
    });
    return vao;
  });
  /** Cuánto se ha movido una pieza con la prenda separada `e` (0 a 1). Lo mismo que hace PIEZA_V, para situar las etiquetas. */
  const mudanza = (p: Pieza, e: number) => {
    // cada pieza sale un poco después que la de encima
    const orden = 1 - p.piso / 8;
    const s = suave(orden * 0.34, 0.66 + orden * 0.34, e);
    return {
      mueve: [p.aparta[0] * PX * s, -p.aparta[1] * PX * s, p.piso * PISO * s] as V3,
      hondura: 1 - p.plano * s,
      onda: Math.sin(s * Math.PI) * 0.045 + s * 0.007,
    };
  };

  /* ---------- puntadas: una tira por hilo; dos juegos, en la tela y sobre el pecho ---------- */
  const enPecho = (x: number, y: number): V3 => {
    const p = enFrente(PECHO[0] + x * MEDIO_LOGO, PECHO[1] - y * MEDIO_LOGO);
    return [p[0], p[1], p[2] + 0.0035];
  };
  const normalPecho = (() => {
    const [a, b, d] = [enPecho(0, 0), enPecho(0.5, 0), enPecho(0, 0.5)];
    return unidad([-(b[2] - a[2]) * (d[1] - a[1]), -(b[0] - a[0]) * (d[2] - a[2]), (b[0] - a[0]) * (d[1] - a[1])]);
  })();
  // la vuelta de la tela ampliada al pecho: mismo encuadre y mismo ángulo, contando la inclinación del pecho
  const SALIDA: Toma = {
    ...BASTIDOR,
    giro: BASTIDOR.giro - Math.atan2(normalPecho[0], normalPecho[2]),
    inclinacion: BASTIDOR.inclinacion + Math.atan2(normalPecho[1], normalPecho[2]),
    mira: enPecho(BASTIDOR.mira[0], BASTIDOR.mira[1]),
    alto: BASTIDOR.alto * MEDIO_LOGO * PX,
    ancho: BASTIDOR.ancho * MEDIO_LOGO * PX,
  };
  const juego = (lugar: (x: number, y: number) => V3) => {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(puntadas.flatMap(([a, b, c, d, color]) => [...lugar(a, b), ...lugar(c, d), color])), gl.STATIC_DRAW);
    [
      [3, 0],
      [3, 12],
      [1, 24],
    ].forEach(([n, desde], i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, 28, desde);
      gl.vertexAttribDivisor(i, 1);
    });
    return vao;
  };
  const enTela = juego((x, y) => [x, y, 0.004]);
  const enCamisa = juego(enPecho);
  const vacio = gl.createVertexArray();

  /* ---------- estado ---------- */
  const estado: Estado = { lugar: 0, abrir: 0, acercar: 0, tela: 0, bordado: 0.35, vuelta: 0, giro: 0, inclinacion: 0, zoom: 1, toque: null, resaltar: null, sujeta: false };
  const va = { lugar: 0, vuelta: 0, giro: 0, inclinacion: 0, zoom: 1, tela: EN_SOMBREADOR[0], telaDe: EN_SOMBREADOR[0], cambio: 1, aguja: 0, previo: 0.35 };
  const apagado = new Map<Parte, number>();
  const PARTES: Parte[] = ['cuello', 'cinta', 'frente', 'mangas', 'espalda', 'urdimbre', 'trama', 'puntadas', 'base'];
  let [ancho, alto, dpr, encendida, cuadro, antes, reloj, nacida] = [1, 1, 1, false, 0, 0, 0, false];
  /** La mano que toca la tela. `p` y las direcciones van en la prenda o, con la tela ampliada, en su plano. */
  const mano = { p: [0, 0, 0] as V3, sale: [0, 0, 1] as V3, dir: [1, 0, 0] as V3, fuerza: 0, rapido: 0, alza: 0, ola: 0, pulso: 0, ciclo: 0, sola: 9 };
  /** Medida y centro del plano de la tela para la mano. */
  let [escalaTela, centroTela] = [1, [0, 0] as readonly [number, number]];
  let mvpCamisa: Mat | null = null;
  let mvpTela: Mat | null = null;
  let abierta = 0;

  const ponFondo = (p: Programa) => {
    const i = tope(Math.floor(va.lugar), 0, FONDOS.length - 2);
    const t = tope(va.lugar - i);
    (['uClaro', 'uHondo'] as const).forEach((n, k) => p.v3(n, FONDOS[i][k].map((c, j) => mezcla(c, FONDOS[i + 1][k][j], t)) as V3));
  };

  /** `gesto`: cuánto se exagera. De lejos hace falta más para que se note. */
  const centroBordado = enPecho(0, 0);
  const ponMano = (p: Programa, gesto: number) => {
    const { sale, dir } = mano;
    p.v3('uMano', mano.p);
    p.v3('uDir', dir);
    p.v3('uSale', sale);
    p.v3('uLado', [sale[1] * dir[2] - sale[2] * dir[1], sale[2] * dir[0] - sale[0] * dir[2], sale[0] * dir[1] - sale[1] * dir[0]]);
    p.n('uFuerza', mano.fuerza);
    p.n('uRapido', mano.rapido);
    p.n('uAlza', mano.alza);
    p.n('uOla', mano.ola);
    p.n('uPulso', mano.pulso);
    p.n('uGesto', gesto);
    p.v4('uCalma', centroBordado, 0.6 * suave(4.9, 5.3, va.lugar));
  };

  const encuadrar = (t: Toma, zoom: number, giro: number, inclinacion: number) => {
    const aspecto = ancho / alto;
    const lejos = Math.max(t.alto, t.ancho / aspecto) / (2 * TAN * zoom);
    const r = girar(t.inclinacion + inclinacion, t.giro + giro, t.ladeo);
    const vista = por(mover(0, 0, -lejos), por(r, mover(-t.mira[0], -t.mira[1], -t.mira[2])));
    const ojo = deshacer(r, [0, 0, lejos]).map((v, i) => v + t.mira[i]) as V3;
    const cerca = Math.max(0.01, lejos - 3);
    return { mvp: por(perspectiva(aspecto, cerca, lejos + 5), vista), ojo, r };
  };

  const gestoPrenda = () => mezcla(2.1, 0.8, suave(1.2, 1.9, va.lugar) * (1 - suave(3, 5, va.lugar)));
  const dibujarPiezas = (p: Programa, e: number, alPintar?: (z: Pieza) => void) => {
    ponMano(p, gestoPrenda());
    piezas.forEach((z, n) => {
      const m = mudanza(z, e);
      p.v3('uMueve', m.mueve);
      p.n('uHondura', m.hondura);
      p.n('uOnda', m.onda);
      p.n('uFase', n + (quieta ? 0 : reloj));
      alPintar?.(z);
      gl.bindVertexArray(mallas[n]);
      gl.drawElements(gl.TRIANGLES, z.malla.indices.length, gl.UNSIGNED_SHORT, 0);
    });
  };
  const apagarDe = (p: Parte) => apagado.get(p) ?? 0;

  const coser = (vao: WebGLVertexArrayObject, mvp: Mat, ojo: V3, luz: V3, normal: V3, grueso: number, hechas: number, fundir: number, apagar: number, claridad = 1, enPrenda = false) => {
    const cuantas = Math.min(puntadas.length, Math.ceil(hechas));
    if (!cuantas || fundir <= 0) return;
    pPuntada.usar();
    ponFondo(pPuntada);
    ponMano(pPuntada, enPrenda ? gestoPrenda() : 0);
    pPuntada.n('uDelante', enPrenda ? 0.0025 : 0);
    pPuntada.m('uVista', mvp);
    pPuntada.v3('uNormal', normal);
    pPuntada.v3('uLuz', luz);
    pPuntada.v3('uOjo', ojo);
    pPuntada.v2('uMarco', lienzo.width, lienzo.height);
    pPuntada.n('uGrueso', grueso);
    pPuntada.n('uUltima', hechas >= puntadas.length ? 1e9 : hechas);
    pPuntada.n('uFundir', fundir);
    pPuntada.n('uApagar', apagar);
    pPuntada.n('uClaridad', claridad);
    gl.bindVertexArray(vao);
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    for (const sombra of [1, 0]) {
      pPuntada.n('uCorrida', sombra);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cuantas);
    }
    gl.depthMask(true);
  };

  const pintarCamisa = (fundir: number) => {
    const l = va.lugar;
    const e = estado.abrir * (1 - suave(1.12, 1.88, l)) * suave(0.2, 0.9, l);
    abierta = e;
    let toma: Toma;
    if (l < 2) toma = entre(entre(ARMADA, PILA, suave(0, 0.6, e)), CUELLO, suave(1, 2, l));
    else if (l <= 3) toma = entre(CUELLO, ENTRADA, suave(2, 2.85, l));
    else toma = entre(SALIDA, FINAL, suave(5.3, 6, l));
    const vaiven = quieta || estado.sujeta ? 0 : Math.sin(reloj * 0.45) * 0.07 * (l < 1 || l > 5.6 ? 1 - e : 0);
    const { mvp, ojo, r } = encuadrar(toma, va.zoom, va.vuelta + va.giro + vaiven, va.inclinacion);
    mvpCamisa = mvp;

    // el sol va con la cámara; al desarmar baja para que cada piso haga sombra en el siguiente
    const luz = unidad(deshacer(r, [mezcla(-0.42, -0.3, e), mezcla(0.5, 0.95, e), mezcla(0.95, 0.5, e)]));
    const eje = unidad([luz[2], 0, -luz[0]]);
    const arriba: V3 = [luz[1] * eje[2] - luz[2] * eje[1], luz[2] * eje[0] - luz[0] * eje[2], luz[0] * eje[1] - luz[1] * eje[0]];
    const k = 1 / mezcla(1.15, 1.75, e);
    const c: V3 = [0, 0, 0.72 * e];
    const punto = (a: V3) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
    const sol = new Float32Array([
      eje[0] * k,
      arriba[0] * k,
      -luz[0] / 2.4,
      0,
      eje[1] * k,
      arriba[1] * k,
      -luz[1] / 2.4,
      0,
      eje[2] * k,
      arriba[2] * k,
      -luz[2] / 2.4,
      0,
      -punto(eje) * k,
      -punto(arriba) * k,
      punto(luz) / 2.4,
      1,
    ]);

    gl.bindFramebuffer(gl.FRAMEBUFFER, cuarto);
    gl.viewport(0, 0, LADO, LADO);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    pSombra.usar();
    pSombra.m('uVista', sol);
    pSombra.m('uSol', sol);
    dibujarPiezas(pSombra, e);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, lienzo.width, lienzo.height);

    pPieza.usar();
    ponFondo(pPieza);
    pPieza.m('uVista', mvp);
    pPieza.m('uSol', sol);
    pPieza.v3('uLuz', luz);
    pPieza.v3('uOjo', ojo);
    pPieza.v2('uMarco', lienzo.width, lienzo.height);
    pPieza.n('uSuave', mezcla(0.0018, 0.0042, e));
    pPieza.i('uSombra', 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, profundidad);
    dibujarPiezas(pPieza, e, (z) => {
      pPieza.n('uApagar', apagarDe(z.parte));
      pPieza.n('uFirme', z.firme ? 1 : 0);
      pPieza.v3('uTono', TONOS[z.tono]);
    });

    if (l > 5) {
      coser(enCamisa, mvp, ojo, luz, normalPecho, GRUESO * 1.25 * MEDIO_LOGO * PX, puntadas.length, fundir, 0, 1.2, true);
    }
  };

  const pintarTela = (fundir: number) => {
    const l = va.lugar;
    const cerca = entre(TELA_LEJOS, TELA_CERCA, estado.acercar);
    const toma = l < 4 ? entre(cerca, MUESTRA, suave(3, 4, l)) : entre(MUESTRA, BASTIDOR, suave(4, 5, l));
    const { mvp, ojo, r } = encuadrar(toma, va.zoom, va.giro, tope(va.inclinacion, -0.55, 0.9));
    mvpTela = mvp;
    // luz rasante: es la que deja ver el relieve
    const luz = unidad(deshacer(r, [-0.62, 0.62, 0.62]).map((v, i) => (i === 2 ? Math.max(v, 0.42) : v)) as V3);
    const costura = suave(4.45, 4.95, l);
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    pTela.usar();
    ponFondo(pTela);
    pTela.m('uVista', mvp);
    pTela.v3('uLuz', luz);
    pTela.v3('uOjo', ojo);
    pTela.v2('uMarco', lienzo.width, lienzo.height);
    pTela.n('uDe', va.telaDe);
    pTela.n('uA', va.tela);
    pTela.n('uCambio', va.cambio);
    // junto al bordado los hilos de la tela se ven a su tamaño real
    pTela.n('uDensidad', mezcla(1, 2.3, suave(4, 4.8, l)));
    pTela.n('uUrdimbre', Math.max(0, apagarDe('trama') - apagarDe('urdimbre')));
    pTela.n('uTrama', Math.max(0, apagarDe('urdimbre') - apagarDe('trama')));
    pTela.n('uApagar', l > 4.5 ? apagarDe('base') : 0);
    pTela.n('uFundir', fundir);
    ponMano(pTela, 1.35);
    [escalaTela, centroTela] = [toma.alto / 0.72, [toma.mira[0], toma.mira[1]]];
    pTela.n('uEscala', escalaTela);
    pTela.v2('uCentro', ...centroTela);
    pTela.n('uFluye', quieta ? 0.5 : 1 - suave(4.4, 4.9, l));
    pTela.n('uReloj', quieta ? 0 : reloj);
    gl.bindVertexArray(vacio);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    if (costura <= 0) return;
    const hechas = estado.bordado * puntadas.length;
    coser(enTela, mvp, ojo, luz, [0, 0, 1], GRUESO, hechas, fundir * costura, apagarDe('puntadas'));
    if (estado.bordado <= 0 || estado.bordado >= 1) return;
    // aguja sobre la última puntada: sube y baja mientras se cose
    const [x0, y0, x1, y1] = puntadas[Math.min(puntadas.length - 1, Math.floor(hechas))];
    const f = hechas % 1;
    const [x, y] = [mezcla(x0, x1, f), mezcla(y0, y1, f)];
    const sube = 0.03 + 0.13 * va.aguja * Math.abs(Math.sin(reloj * 26)) + 0.05 * (1 - va.aguja);
    pTrazo.usar();
    pTrazo.m('uVista', mvp);
    pTrazo.n('uAspecto', ancho / alto);
    pTrazo.n('uFundir', fundir * costura * (1 - apagarDe('puntadas') * 0.8));
    const trazo = (de: V3, hasta: V3, grueso: number, metal: number) => {
      pTrazo.v3('uDe', de);
      pTrazo.v3('uHasta', hasta);
      pTrazo.n('uAncho', grueso / TAN);
      pTrazo.n('uMetal', metal);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    gl.bindVertexArray(vacio);
    trazo([x, y, 0.006], [x + 0.012, y + 0.012, sube + 0.16], 0.0045, 0);
    trazo([x, y, sube], [x + 0.09, y + 0.09, sube + 1.25], 0.013, 1);
  };

  const pintar = () => {
    const l = va.lugar;
    const tela = suave(2.55, 2.86, l) * (1 - suave(5.08, 5.3, l));
    gl.viewport(0, 0, lienzo.width, lienzo.height);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
    pFondo.usar();
    ponFondo(pFondo);
    gl.bindVertexArray(vacio);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    mvpCamisa = mvpTela = null;
    if (tela < 1) pintarCamisa(1);
    if (tela > 0) pintarTela(tela);
  };

  /** Punto de la prenda bajo el cursor: el vértice de fuera más cercano que mira a la cámara. */
  const palpar = (m: Mat, x: number, y: number): { p: V3; n: V3 } | null => {
    let mejor = Infinity;
    let hallado: { p: V3; n: V3 } | null = null;
    for (const { malla } of piezas) {
      const d = malla.datos;
      for (let k = 0; k < d.length; k += POR_VERTICE) {
        if (!d[k + 10]) continue;
        const w = m[3] * d[k] + m[7] * d[k + 1] + m[11] * d[k + 2] + m[15];
        const dx = ((m[0] * d[k] + m[4] * d[k + 1] + m[8] * d[k + 2] + m[12]) / w) * 0.5 + 0.5 - x;
        const dy = 0.5 - ((m[1] * d[k] + m[5] * d[k + 1] + m[9] * d[k + 2] + m[13]) / w) * 0.5 - y;
        const lejos = Math.hypot(dx * (ancho / alto), dy);
        // m[3], m[7], m[11] apuntan hacia el fondo: la cara visible va en contra
        if (lejos > 0.03 || m[3] * d[k + 3] + m[7] * d[k + 4] + m[11] * d[k + 5] > -0.05) continue;
        const valor = w + lejos * 4;
        if (valor < mejor) [mejor, hallado] = [valor, { p: [d[k], d[k + 1], d[k + 2]], n: [d[k + 3], d[k + 4], d[k + 5]] }];
      }
    }
    return hallado;
  };
  /** Punto del plano de la tela bajo el cursor, en la medida de la mano. */
  const palparTela = (m: Mat, x: number, y: number): V3 => {
    const [X, Y] = [x * 2 - 1, 1 - y * 2];
    const [a, b, c] = [m[0] - X * m[3], m[4] - X * m[7], X * m[15] - m[12]];
    const [d, e, f] = [m[1] - Y * m[3], m[5] - Y * m[7], Y * m[15] - m[13]];
    const det = a * e - b * d;
    return [((c * e - b * f) / det - centroTela[0]) / escalaTela, ((a * f - c * d) / det - centroTela[1]) / escalaTela, 0];
  };

  /** Lo que hace la mano sola: acaricia, pellizca, suelta y descansa. */
  const CICLO = 8.4;
  const recorrido = (enPlano: boolean): { p: V3; n: V3 } => {
    const t = Math.min(mano.ciclo % CICLO, 5.2);
    const a = Math.min(t, 3.7) / 3.7;
    const [x, y] = [Math.sin(a * Math.PI * 1.7 - 0.9), a * 2 - 1 + 0.25 * Math.sin(a * 9)];
    if (enPlano) return { p: [x * 0.2, -y * 0.12, 0], n: [0, 0, 1] };
    const l = va.lugar;
    const giro = ARMADA.giro + va.vuelta + va.giro;
    const lugar = (u: number, v: number): V3 => {
      if (l > 1.4 && l < 3) return torso(u * 0.4, 268 + v * 26, true);
      if (Math.abs(Math.cos(giro)) > 0.5) return torso(u * 0.5, (l > 5 ? 600 : 500) + v * (l > 5 ? 110 : 170), Math.cos(giro) > 0);
      return manga(Math.sin(giro) > 0 ? -1 : 1, (1 + u * 0.12) % 1, 0.55 + v * 0.25);
    };
    const [p, q, r] = [lugar(x, y), lugar(x + 0.05, y), lugar(x, y + 0.05)];
    const [s, d] = [q.map((c, i) => c - p[i]), r.map((c, i) => c - p[i])];
    const n = unidad([s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]]);
    // hacia fuera del cuerpo o del brazo
    const fuera = Math.abs(Math.cos(giro)) > 0.5 || (l > 1.4 && l < 3) ? n[2] * p[2] : n[0] * p[0];
    return { p, n: fuera < 0 ? (n.map((c) => -c) as V3) : n };
  };

  const moverMano = (dt: number): boolean => {
    if (quieta) return false;
    const l = va.lugar;
    const enPlano = l > 2.7 && l < 5.2;
    // con las piezas separadas o la aguja cosiendo, la mano se retira
    const puede = enPlano ? l < 4.5 : (l < 0.6 || l > 1.4) && abierta < 0.05;
    let meta: { p: V3; n: V3 } | null = null;
    let alza = 0;
    if (estado.toque && !(estado.sujeta && !enPlano)) {
      const [x, y] = estado.toque;
      if (enPlano ? mvpTela : mvpCamisa) meta = enPlano ? { p: palparTela(mvpTela!, x, y), n: [0, 0, 1] } : palpar(mvpCamisa!, x, y);
      mano.sola = 0;
      mano.ciclo = 0;
    } else {
      mano.sola += dt;
      if (mano.sola > 1.4 && !estado.sujeta) {
        mano.ciclo += dt;
        const t = mano.ciclo % CICLO;
        if (t < 3.7 || (t > 4.2 && t < 5.9)) meta = recorrido(enPlano);
        if (t > 4.4 && t < 5.9) alza = suave(4.4, 5.5, t);
      }
    }
    if (!puede) [meta, alza] = [null, 0];
    const lejos = meta ? Math.hypot(...meta.p.map((c, i) => c - mano.p[i])) : 0;
    // para cambiar de sitio primero suelta: así la tela no da un salto
    const suelta = !meta || (lejos > 0.24 && mano.fuerza + mano.alza > 0.04);
    if (meta && !suelta) {
      const k = mano.fuerza + mano.alza < 0.04 ? 1 : 1 - Math.exp(-dt * 11);
      const paso = meta.p.map((c, i) => (c - mano.p[i]) * k) as V3;
      const rapidez = k < 1 ? Math.hypot(...paso) / dt : 0;
      mano.p = mano.p.map((c, i) => c + paso[i]) as V3;
      mano.sale = unidad(mano.sale.map((c, i) => mezcla(c, meta.n[i], k) + 1e-6) as V3);
      if (rapidez > 0.03) mano.dir = mano.dir.map((c, i) => mezcla(c, paso[i] / (rapidez * dt), 1 - Math.exp(-dt * 7))) as V3;
      mano.rapido += (tope(rapidez / 0.3) - mano.rapido) * (1 - Math.exp(-dt * 7));
      mano.ola = Math.max(mano.ola, mano.rapido * 0.55);
    } else mano.rapido *= Math.exp(-dt * 6);
    // la dirección siempre va sobre la tela
    const fuera = mano.dir.reduce((s, c, i) => s + c * mano.sale[i], 0);
    const plana = mano.dir.map((c, i) => c - fuera * mano.sale[i]) as V3;
    mano.dir = Math.hypot(...plana) > 0.02 ? unidad(plana) : unidad([mano.sale[2], 0, -mano.sale[0] + 1e-4]);
    const aprieta = suelta || alza > 0 ? 0 : 1;
    mano.fuerza += (aprieta - mano.fuerza) * (1 - Math.exp(-dt * (aprieta ? 6 : 8)));
    const antes = mano.alza;
    mano.alza += ((suelta ? 0 : alza) - mano.alza) * (1 - Math.exp(-dt * 10));
    if (antes > 0.2 && mano.alza < antes) mano.ola = 1; // al soltar el pellizco, la tela ondea
    mano.ola *= Math.exp(-dt * 1.3);
    mano.pulso += dt * 9;
    return puede || mano.fuerza + mano.alza + mano.ola > 0.01;
  };

  /** Avanza lo que persigue al estado; devuelve si algo sigue moviéndose. */
  const avanzar = (dt: number): boolean => {
    let vivo = false;
    const hacia = (de: number, a: number, ritmo: number) => {
      if (quieta || Math.abs(a - de) < 0.0004) return a;
      vivo = true;
      return de + (a - de) * (1 - Math.exp(-dt * ritmo));
    };
    va.lugar = hacia(va.lugar, estado.lugar, 9);
    va.vuelta = hacia(va.vuelta, estado.vuelta, 9);
    va.giro = hacia(va.giro, estado.giro, 16);
    va.inclinacion = hacia(va.inclinacion, estado.inclinacion, 16);
    va.zoom = hacia(va.zoom, estado.zoom, 11);
    const tela = EN_SOMBREADOR[estado.tela];
    if (tela !== va.tela && va.cambio >= 1) {
      va.telaDe = va.tela;
      va.tela = tela;
      va.cambio = 0;
    }
    if (va.cambio < 1) {
      va.cambio = quieta ? 1 : Math.min(1, va.cambio + dt / 0.75);
      vivo = true;
    }
    for (const p of PARTES) {
      const n = estado.resaltar && estado.resaltar !== p ? 1 : 0;
      apagado.set(p, hacia(apagado.get(p) ?? 0, n, 9));
    }
    const cose = estado.bordado !== va.previo ? 1 : 0;
    va.previo = estado.bordado;
    va.aguja = hacia(va.aguja, cose, 10);
    if (moverMano(dt)) vivo = true;
    const respira = !quieta && (va.lugar < 2 || va.lugar > 5.2);
    return vivo || respira || estado.sujeta;
  };

  const latir = (ahora: number) => {
    cuadro = 0;
    const dt = tope((ahora - antes) / 1000, 0.001, 0.05);
    antes = ahora;
    reloj += dt;
    const sigue = avanzar(dt);
    pintar();
    alDibujar();
    if (sigue) despertar();
  };
  const despertar = () => {
    if (cuadro || !encendida || gl.isContextLost()) return;
    cuadro = requestAnimationFrame(latir);
  };

  /** Proyecta un punto a fracción del marco. */
  const proyectar = (m: Mat, [x, y, z]: V3): readonly [number, number] => {
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w) * 0.5 + 0.5, 0.5 - ((m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5];
  };

  // Un dibujo de cada parte, chico y fuera de la vista: la tarjeta gráfica prepara cada tipo la primera vez, y así no lo hace al llegar
  for (const l of [0, 2.7, 4.7, 6]) {
    await respiro();
    va.lugar = l;
    pintar();
  }
  va.lugar = 0;

  return {
    estado,
    despertar,
    activar(si) {
      encendida = si;
      if (si) {
        // la primera vez aparece ya en su sitio, sin recorrer los capítulos de golpe
        if (!nacida) [va.lugar, va.vuelta] = [estado.lugar, estado.vuelta];
        nacida = true;
        antes = performance.now();
        despertar();
      } else {
        cancelAnimationFrame(cuadro);
        cuadro = 0;
      }
    },
    medir(w, h) {
      [ancho, alto] = [Math.max(1, w), Math.max(1, h)];
      dpr = Math.min(devicePixelRatio || 1, ancho * alto > 600_000 ? 1.5 : 2);
      lienzo.width = Math.round(ancho * dpr);
      lienzo.height = Math.round(alto * dpr);
      despertar();
    },
    punto(parte) {
      const l = va.lugar;
      if (parte === 'puntadas' && l > 5.5) return mvpCamisa && proyectar(mvpCamisa, enPecho(1.02, 0.42));
      if (mvpTela && l > 2.86 && l < 5.08) {
        // al centro de un trazo claro (trama) y del hueco oscuro entre dos (urdimbre): ver `lisa` en sombreadores.ts
        const enTrazo = (columna: number, fila: number): V3 => {
          const x = (columna + 0.5) * 0.62;
          return [x / 118, (fila + 0.5 + x * 0.545) / 0.839 / 118, 0];
        };
        if (parte === 'urdimbre') return proyectar(mvpTela, enTrazo(-4, 6.5));
        if (parte === 'trama') return proyectar(mvpTela, enTrazo(8, 1));
        if (parte === 'puntadas') return proyectar(mvpTela, [-0.72, 0.16, 0]);
        if (parte === 'base') return proyectar(mvpTela, [0.3, -0.62, 0]);
        return null;
      }
      if (!mvpCamisa || l > 2.86) return null;
      const p = piezas.find((z) => z.parte === parte);
      if (!p) return null;
      const { mueve, hondura } = mudanza(p, abierta);
      return proyectar(mvpCamisa, [p.ancla[0] + mueve[0], p.ancla[1] + mueve[1], p.ancla[2] * hondura + mueve[2]]);
    },
    destruir() {
      cancelAnimationFrame(cuadro);
      encendida = false;
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
