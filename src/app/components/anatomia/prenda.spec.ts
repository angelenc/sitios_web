import { describe, expect, it } from 'vitest';
import { AXILA, MEDIDAS, POR_VERTICE, PX, V3, borde, crearPiezas, escote, manga, medioAncho, ruedo, torso } from './prenda';

const separados = (a: V3, b: V3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const PUNTA = borde(MEDIDAS.hombros / 2, true);

describe('la playera armada', () => {
  it('cierra en hombros y costados: delante y detrás son la misma línea', () => {
    for (const u of [0.4, 0.5, 0.6, 0.8, 1]) {
      const y = borde(u * 220, true);
      for (const lado of [-1, 1]) expect(separados(torso(lado * u, y, true), torso(lado * u, y, false))).toBeLessThan(0.002);
    }
    expect(ruedo(1, true)).toBe(ruedo(1, false));
    for (let y = AXILA; y <= ruedo(1, true); y += 20) for (const lado of [-1, 1]) expect(separados(torso(lado, y, true), torso(lado, y, false))).toBeLessThan(0.002);
  });

  it('cada manga nace en la sisa y da la vuelta completa', () => {
    for (const lado of [-1, 1] as const) {
      for (const v of [0, 0.1, 0.25, 0.4, 0.5]) {
        const y = PUNTA + (AXILA - PUNTA) * ((1 - Math.cos(v * 2 * Math.PI)) / 2);
        expect(separados(manga(lado, v, 0), torso(lado, y, true))).toBeLessThan(0.001);
        expect(separados(manga(lado, 1 - v, 0), torso(lado, y, false))).toBeLessThan(0.001);
      }
      for (const s of [0, 0.5, 1]) expect(separados(manga(lado, 0, s), manga(lado, 1, s))).toBeLessThan(0.001);
    }
  });

  it('la manga no atraviesa el cuerpo', () => {
    for (let s = 0.02; s <= 1; s += 0.02)
      for (let v = 0; v < 1; v += 0.02) {
        const p = manga(1, v, s);
        const [dx, y] = [p[0] / PX - 2, 505 - p[1] / PX];
        if (y < AXILA || y > ruedo(1, true)) continue;
        expect(dx).toBeGreaterThan(medioAncho(y) - 1);
      }
  });

  it('guarda las proporciones de una playera de manga corta', () => {
    const { hombros, cuello, largo } = MEDIDAS;
    expect(cuello / hombros).toBeCloseTo(0.39, 1);
    expect(hombros / largo).toBeCloseTo(0.62, 1);
    const boca = (manga(1, 0, 1)[1] + manga(1, 0.5, 1)[1]) / 2 / PX;
    expect(505 - boca).toBeLessThan(AXILA + 40); // la manga termina cerca de la axila
  });

  it('el escote es una curva seguida, sin saltos al pasar del frente a la espalda', () => {
    for (let i = 1; i <= 4000; i++) expect(separados(escote(i / 4000), escote((i - 1) / 4000))).toBeLessThan(0.006);
  });

  it('cada pieza es un sólido: toda arista la comparten dos triángulos', () => {
    for (const { parte, malla } of crearPiezas()) {
      const id = (k: number) => [0, 1, 2].map((c) => malla.datos[k * POR_VERTICE + c].toFixed(5)).join();
      const aristas = new Map<string, number>();
      for (let t = 0; t < malla.indices.length; t += 3) {
        const v = [0, 1, 2].map((c) => id(malla.indices[t + c]));
        if (new Set(v).size < 3) continue; // triángulo sin área
        for (let c = 0; c < 3; c++) {
          const arista = [v[c], v[(c + 1) % 3]].sort().join('|');
          aristas.set(arista, (aristas.get(arista) ?? 0) + 1);
        }
      }
      expect([parte, [...aristas.values()].filter((n) => n % 2).length]).toEqual([parte, 0]);
      expect(malla.datos.every(Number.isFinite)).toBe(true);
    }
  });
});
