import { describe, expect, it } from 'vitest';
import { rellenar } from './puntadas';

describe('rellenar', () => {
  const cuadro = (x: number, y: number) => x >= 20 && x < 180 && y >= 20 && y < 80;
  const puntadas = rellenar(cuadro, 200, 100, 0, 5, 60);

  it('no sale de la figura y respeta el largo de la puntada', () => {
    for (const [a, b, c, d] of puntadas) {
      for (const x of [a, c]) expect(x).toBeGreaterThanOrEqual(19), expect(x).toBeLessThanOrEqual(181);
      for (const y of [b, d]) expect(y).toBeGreaterThanOrEqual(19), expect(y).toBeLessThanOrEqual(81);
      expect(Math.hypot(c - a, d - b)).toBeLessThan(60 * 1.6);
    }
  });

  it('cose en zigzag: cada hilera vuelve por donde terminó la anterior', () => {
    const sentidos = [...new Map(puntadas.map(([a, b, c]) => [b, Math.sign(c - a)])).values()];
    expect(sentidos.length).toBeGreaterThan(8);
    sentidos.slice(1).forEach((s, i) => expect(s).toBe(-sentidos[i]));
  });
});
