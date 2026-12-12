import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

declare const ngDevMode: unknown;

bootstrapApplication(App, appConfig)
  .catch((err) => console.error(err));

// Solo en desarrollo (la build de producción elimina este bloque): prueba de manchas en la consola
if (typeof ngDevMode === 'undefined' || ngDevMode) {
  import('./app/utils/verificar-colores').then((m) => Object.assign(window, { verificarColores: m }));
}
