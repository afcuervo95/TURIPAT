import { Routes } from '@angular/router';
import { adminGuard } from '@core/guards/admin.guard';
import { AdminLayout } from '../../layouts/admin-layout/admin-layout';

/** Rutas del panel de administración (paquete 6 · Mockups 41–46 · RF-26). */
export const ADMIN_ROUTES: Routes = [
  {
    path: 'login',
    title: 'Ingresar · TURIPAT Administración',
    loadComponent: () =>
      import('./pages/admin-login-page/admin-login-page').then((m) => m.AdminLoginPage),
  },
  {
    path: '',
    component: AdminLayout,
    canActivate: [adminGuard],
    children: [
      {
        path: 'categorias',
        title: 'Categorías · TURIPAT Administración',
        loadComponent: () =>
          import('./pages/categories-page/categories-page').then((m) => m.CategoriesPage),
      },
      {
        path: 'sitios',
        title: 'Sitios patrimoniales · TURIPAT Administración',
        loadComponent: () => import('./pages/sites-page/sites-page').then((m) => m.SitesPage),
      },
      { path: '', redirectTo: 'categorias', pathMatch: 'full' },
    ],
  },
];
