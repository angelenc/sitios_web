/** Las tallas de hombre son números (28 a 48) y las de mujer, letras (XCH a XXXG). Todas las prendas traen las dos listas. */
export const deHombre = (tallas: readonly string[]): string[] => tallas.filter((t) => /^\d/.test(t));
export const deMujer = (tallas: readonly string[]): string[] => tallas.filter((t) => !/^\d/.test(t));
