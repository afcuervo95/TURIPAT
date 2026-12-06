import { Routes } from '@angular/router';
import { guestGuard } from '@core/guards/guest.guard';
import { merchantGuard } from '@core/guards/merchant.guard';

export const MERCHANT_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'login' },
  {
    path: '',
    loadComponent: () =>
      import('@layouts/merchant-auth-layout/merchant-auth-layout').then(
        (m) => m.MerchantAuthLayout,
      ),
    canActivate: [guestGuard],
    children: [
      {
        path: 'login',
        title: 'Ingresar · TURIPAT Comercios',
        loadComponent: () => import('./auth/pages/login-page/login-page').then((m) => m.LoginPage),
      },
    ],
  },
  {
    // El registro trae su propio diseño (panel de marca + formulario), por eso va fuera del layout del login.
    path: 'register',
    title: 'Registra tu negocio · TURIPAT Comercios',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./auth/pages/register-page/register-page').then((m) => m.RegisterPage),
  },
  {
    // Panel del comercio: menú lateral + contenido. Cada módulo es una ruta hija de este layout
    // y una entrada en `layouts/merchant-layout/merchant-nav.ts` (ahí están los pasos).
    path: '',
    canActivate: [merchantGuard],
    loadComponent: () =>
      import('@layouts/merchant-layout/merchant-layout').then((m) => m.MerchantLayout),
    children: [
      {
        path: 'dashboard',
        title: 'Resumen · TURIPAT Comercios',
        loadComponent: () =>
          import('./dashboard/pages/dashboard-page/dashboard-page').then((m) => m.DashboardPage),
      },
      {
        path: 'profile',
        title: 'Mi negocio · TURIPAT Comercios',
        loadComponent: () =>
          import('./profile/pages/profile-page/profile-page').then((m) => m.ProfilePage),
      },
      {
        path: 'qr',
        title: 'Código QR · TURIPAT Comercios',
        loadComponent: () => import('./qr/pages/qr-page/qr-page').then((m) => m.QrPage),
      },
      {
        path: 'redeem',
        title: 'Canjear cupón · TURIPAT Comercios',
        loadComponent: () =>
          import('./redemption/pages/redeem-page/redeem-page').then((m) => m.RedeemPage),
      },
    ],
  },
];
