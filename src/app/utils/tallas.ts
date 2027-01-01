/** Las tallas de hombre son números (28 a 48) y las de mujer, letras (XCH a XXXG). Todas las prendas traen las dos listas. */
export const deHombre = (tallas: readonly string[]): string[] => tallas.filter((t) => /^\d/.test(t));
export const deMujer = (tallas: readonly string[]): string[] => tallas.filter((t) => !/^\d/.test(t));

const UNION = ' / ';
/** El cliente puede dar número, letra o ambos: «32», «M» o «32 / M». El servidor espera este mismo texto (ApiController). */
export const unirTalla = (numero: string, letra: string): string => [numero, letra].filter(Boolean).join(UNION);
/** Lo contrario de unirTalla; lo que falte queda vacío. */
export function separarTalla(talla: string): { numero: string; letra: string } {
  const partes = talla.split(UNION).filter(Boolean);
  return { numero: deHombre(partes)[0] ?? '', letra: deMujer(partes)[0] ?? '' };
}
