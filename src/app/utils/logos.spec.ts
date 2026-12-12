import { CONTRASTE_MINIMO, CONTRASTE_TEXTO_MINIMO, contraste, luzRelativa, tintaLegible } from './logos';

const contrasteDe = (a: readonly number[], b: readonly number[]) => contraste(luzRelativa(a), luzRelativa(b));

describe('tintaLegible', () => {
  it('no toca una tinta que ya contrasta (blanco sobre azul)', () => {
    expect(tintaLegible([255, 255, 255], [29, 78, 216])).toEqual([255, 255, 255]);
  });

  it('oscurece una tinta clara sobre un color claro (blanco sobre amarillo)', () => {
    const t = tintaLegible([255, 255, 255], [244, 230, 60]);
    expect(contrasteDe(t, [244, 230, 60])).toBeGreaterThanOrEqual(CONTRASTE_MINIMO);
    expect(t[0]).toBeLessThan(200);
  });

  it('conserva el tono al ajustar (cian sobre verde sigue siendo cian)', () => {
    const t = tintaLegible([90, 200, 230], [60, 201, 60]);
    expect(contrasteDe(t, [60, 201, 60])).toBeGreaterThanOrEqual(CONTRASTE_MINIMO);
    expect(t[2]).toBeGreaterThan(t[0]); // azul > rojo: sigue siendo un cian, solo más oscuro
  });

  it('aclara una tinta oscura sobre negro', () => {
    const t = tintaLegible([30, 40, 90], [21, 21, 21]);
    expect(contrasteDe(t, [21, 21, 21])).toBeGreaterThanOrEqual(CONTRASTE_MINIMO);
  });

  it('al texto bordado fino le pide el contraste de texto pequeño', () => {
    // Blanco sobre azul basta para un logo (≥ 2.2) pero no para letras finas (≥ 3.5)
    const azulClaro: readonly number[] = [90, 140, 230];
    expect(tintaLegible([255, 255, 255], azulClaro)).toEqual([255, 255, 255]);
    const t = tintaLegible([255, 255, 255], azulClaro, true);
    expect(contrasteDe(t, azulClaro)).toBeGreaterThanOrEqual(CONTRASTE_TEXTO_MINIMO);
  });
});
