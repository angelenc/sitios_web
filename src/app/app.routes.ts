import { Routes } from '@angular/router';

/** Todas las páginas se cargan bajo demanda desde aquí: ningún otro archivo las importa. */
export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./pages/catalogo/catalogo.page').then((m) => m.CatalogoPage),
    title: 'Catálogo · Uni +',
  },
  {
    path: 'producto/:slug',
    loadComponent: () => import('./pages/producto/producto.page').then((m) => m.ProductoPage),
    title: 'Producto · Uni +',
  },
  {
    path: 'carrito',
    loadComponent: () => import('./pages/carrito/carrito.page').then((m) => m.CarritoPage),
    title: 'Carrito · Uni +',
  },
  {
    path: 'clientes',
    loadComponent: () => import('./pages/mis-cotizaciones/mis-cotizaciones.page').then((m) => m.MisCotizacionesPage),
    title: 'Clientes · Uni +',
  },
  {
    path: 'privacidad',
    loadComponent: () => import('./pages/privacidad/privacidad.page').then((m) => m.PrivacidadPage),
    title: 'Políticas de privacidad · Uni +',
  },
  {
    // Panel interno del equipo (pide usuario y clave); no tiene enlace en el menú público.
    path: 'equipo',
    loadComponent: () => import('./pages/clientes/clientes.page').then((m) => m.ClientesPage),
    title: 'Equipo · Uni +',
  },
  { path: '**', redirectTo: '' },
];
