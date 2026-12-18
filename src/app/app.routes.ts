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
    loadComponent: () => import('./pages/clientes/clientes.page').then((m) => m.ClientesPage),
    title: 'Clientes · Uni +',
  },
  { path: '**', redirectTo: '' },
];
