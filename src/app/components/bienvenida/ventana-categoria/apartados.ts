/** Las cuatro categorías de la franja de datos; cada una abre su ventana. El orden es el de la franja y las pestañas. */
export const APARTADOS = ['modelos', 'telas', 'tallas', 'bordado'] as const;
/** Los tres pasos de «Cómo cotizar» del catálogo: usan la misma ventana, con sus propias pestañas. */
export const PASOS = ['modelo', 'talla', 'cotiza'] as const;

export type Paso = (typeof PASOS)[number];
export type Apartado = (typeof APARTADOS)[number] | Paso;
