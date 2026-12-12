import { Routes } from '@angular/router';
import { CatalogoPage } from './pages/catalogo/catalogo.page';
import { ClientesPage } from './pages/clientes/clientes.page';
import { ProductoPage } from './pages/producto/producto.page';

export const routes: Routes = [
  { path: '', component: CatalogoPage, title: 'Catálogo · Uni +' },
  { path: 'producto/:slug', component: ProductoPage, title: 'Producto · Uni +' },
  { path: 'clientes', component: ClientesPage, title: 'Clientes · Uni +' },
  { path: '**', redirectTo: '' },
];
