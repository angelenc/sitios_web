/** Suelta el hilo hasta que el navegador tenga un hueco: el trabajo largo se parte con esto y la página no se congela. */
export const respiro = (): Promise<void> =>
  new Promise((sigue) => ('requestIdleCallback' in globalThis ? requestIdleCallback(() => sigue(), { timeout: 150 }) : setTimeout(sigue)));
