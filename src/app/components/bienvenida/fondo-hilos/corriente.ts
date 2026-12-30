export interface OpcionesCorriente {
  ancho: number;
  alto: number;
  /** Altura (px) donde las líneas se juntan más. */
  foco: number;
  /** Distancia entre muestras (px). */
  paso: number;
  lineas: number;
  /** Índices de las líneas de las que salen filamentos. */
  primarias: readonly number[];
  fase: number;
  amplitud: number;
  /** Tiempo en segundos. */
  t: number;
}

/** Separación mínima entre dos líneas vecinas (px). */
export const SEPARACION = 5;
const VUELTA = 2 * Math.PI;

/**
 * Alturas de cada línea, muestreadas desde x = -paso. Solo senos y cosenos del tiempo: ni azar ni saltos.
 * Las líneas se apilan de arriba abajo sumando separaciones siempre mayores que SEPARACION, así que no pueden cruzarse;
 * los filamentos viven entre una primaria y su vecina.
 */
export function corriente({ ancho, alto, foco, paso, lineas: n, primarias, fase, amplitud, t }: OpcionesCorriente) {
  const muestras = Math.ceil(ancho / paso) + 4;
  const lineas = Array.from({ length: n }, () => new Float32Array(muestras));
  const f = foco / alto;
  // Las líneas se acercan entre sí alrededor del foco
  const lugares = lineas.map((_, i) => {
    const d = (i + 0.4) / n - f;
    return f + d * (1 - 0.5 * Math.exp(-((d / 0.13) ** 2)));
  });

  for (let j = 0; j < muestras; j++) {
    const x = (j - 1) * paso;
    // Dos deformaciones lentas del espacio: abren y cierran las separaciones como curvas de nivel
    const ancha = (x * VUELTA) / 1500 - (t * VUELTA) / 45;
    const corta = (x * VUELTA) / 820 + (t * VUELTA) / 45;
    let previa = 0;
    for (let i = 0; i < n; i++) {
      const s = lugares[i];
      const p = i * fase;
      const relieve = 0.052 * Math.sin(s * 9 + ancha) + 0.016 * Math.sin(s * 23 - corta + 1.3);
      const ola =
        0.74 * Math.sin((x * VUELTA) / 500 - (t * VUELTA) / 40 + p) +
        0.16 * Math.sin((x * VUELTA) / 215 - (t * VUELTA) / 34 + p * 1.7) +
        0.1 * Math.cos((x * VUELTA) / 330 + (t * VUELTA) / 45);
      let y = alto * (s + relieve) + amplitud * ola;
      if (i) {
        // Máximo suave: la separación nunca baja de SEPARACION y la curva no hace esquinas
        const d = y - previa - SEPARACION;
        y = previa + SEPARACION + (d + Math.sqrt(d * d + 64)) / 2;
      }
      lineas[i][j] = previa = y;
    }
  }

  const filamentos = primarias.flatMap((i, k) =>
    [i - 1, i + 1]
      .filter((v) => v >= 0 && v < n)
      .map((vecina, lado) =>
        lineas[i].map((y, j) => {
          const x = (j - 1) * paso;
          // 0 = pegado a la primaria; nunca llega a la vecina
          const suelto = 0.62 * Math.sin((x * Math.PI) / (640 + 110 * k + 90 * lado) - (t * Math.PI) / 45 + k * 1.9 + lado * 1.1) ** 2;
          return y + (lineas[vecina][j] - y) * suelto;
        }),
      ),
  );
  return { lineas, filamentos };
}
