import { respiro } from './respiro';

/** Una puntada: de dónde a dónde va el hilo, en unidades del bordado (x de -1 a 1, y hacia arriba), y su color. */
export type Puntada = readonly [x0: number, y0: number, x1: number, y1: number, color: 0 | 1];

const LIENZO = { ancho: 1200, alto: 560 };
/** Separación entre hileras y largo máximo de una puntada, en px del lienzo. */
const PASO = 5;
const LARGO = 62;

/**
 * Rellena una figura con hileras de puntadas a `angulo` radianes, en zigzag como la máquina.
 * `dentro(x, y)` dice si un punto es de la figura. Las hileras largas se parten, con el corte corrido de una a otra.
 */
export function rellenar(dentro: (x: number, y: number) => boolean, ancho: number, alto: number, angulo: number, paso = PASO, largo = LARGO): [number, number, number, number][] {
  const [c, s] = [Math.cos(angulo), Math.sin(angulo)];
  const radio = Math.hypot(ancho, alto) / 2;
  const punto = (u: number, v: number): [number, number] => [ancho / 2 + u * c - v * s, alto / 2 + u * s + v * c];
  const salida: [number, number, number, number][] = [];
  for (let v = -radio, fila = 0; v < radio; v += paso, fila++) {
    const hilera: [number, number, number, number][] = [];
    let inicio: number | null = null;
    for (let u = -radio; u <= radio; u++) {
      const [x, y] = punto(u, v);
      if (dentro(x, y)) inicio ??= u;
      else if (inicio !== null) {
        const partes = Math.ceil((u - inicio) / largo);
        // el corte se corre un tercio en cada hilera para que no se marque una línea
        const corrido = partes > 1 ? ((fila % 3) - 1) * (largo / 3.5) : 0;
        const cortes = Array.from({ length: partes + 1 }, (_, i) => inicio! + ((u - inicio!) * i) / partes + (i && i < partes ? corrido : 0));
        if (u - inicio > 3) for (let i = 0; i < partes; i++) hilera.push([...punto(cortes[i], v), ...punto(cortes[i + 1], v)]);
        inicio = null;
      }
    }
    salida.push(...(fila % 2 ? hilera.reverse().map(([a, b, d, e]): [number, number, number, number] => [d, e, a, b]) : hilera));
  }
  return salida;
}

/** El bordado de la marca: «Uni» letra por letra y la estrella de cuatro puntas del logotipo. */
export async function bordarMarca(): Promise<Puntada[]> {
  const { ancho, alto } = LIENZO;
  const fuente = '600 560px Fraunces';
  await document.fonts.load(fuente, 'Uni').catch(() => undefined);
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  const g = lienzo.getContext('2d', { willReadFrequently: true })!;
  g.font = `${fuente}, Georgia, serif`;
  g.lineWidth = 14;
  g.lineJoin = 'round';
  const total = g.measureText('Uni').width + 300;
  const izquierda = (ancho - total) / 2;

  const puntadas: Puntada[] = [];
  const coser = async (angulo: number, color: 0 | 1) => {
    await respiro();
    const px = g.getImageData(0, 0, ancho, alto).data;
    const dentro = (x: number, y: number) => x >= 0 && y >= 0 && x < ancho && y < alto && px[((y | 0) * ancho + (x | 0)) * 4 + 3] > 127;
    for (const [a, b, c, d] of rellenar(dentro, ancho, alto, angulo)) {
      puntadas.push([(a / ancho) * 2 - 1, (alto / 2 - b) / (ancho / 2), (c / ancho) * 2 - 1, (alto / 2 - d) / (ancho / 2), color]);
    }
    g.clearRect(0, 0, ancho, alto);
  };

  for (const [i, letra] of [...'Uni'].entries()) {
    g.fillText(letra, izquierda + g.measureText('Uni'.slice(0, i)).width, 480);
    // los trazos finos de la letra no se pueden bordar: se engrosan
    g.strokeText(letra, izquierda + g.measureText('Uni'.slice(0, i)).width, 480);
    await coser([-0.2, 0.24, -0.2][i], 0);
  }
  // estrella: cada mitad con su dirección, para que la luz las separe
  const [cx, cy, r] = [izquierda + total - 130, 290, 165];
  for (const lado of [-1, 1]) {
    g.beginPath();
    g.moveTo(cx, cy - r);
    g.quadraticCurveTo(cx + lado * 22, cy - 22, cx + lado * r, cy);
    g.quadraticCurveTo(cx + lado * 22, cy + 22, cx, cy + r);
    g.fill();
    await coser(lado * 0.7, 1);
  }
  return puntadas;
}
