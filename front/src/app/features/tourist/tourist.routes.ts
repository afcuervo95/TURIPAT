import { Routes } from '@angular/router';

export const TOURIST_ROUTES: Routes = [
  {
    // T11: crear cuenta (opcional). Pantalla completa, por eso va fuera del panel con barra inferior.
    path: 'sign-up',
    title: 'Crea tu cuenta · TURIPAT',
    loadComponent: () =>
      import('../auth/pages/sign-up-page/sign-up-page').then((m) => m.SignUpPage),
  },
  {
    // Iniciar sesión del turista (opcional). Pantalla completa, igual que crear cuenta.
    path: 'sign-in',
    title: 'Inicia sesión · TURIPAT',
    loadComponent: () =>
      import('../auth/pages/sign-in-page/sign-in-page').then((m) => m.SignInPage),
  },
  {
    // Panel del turista (raíz): contenido + barra inferior. Cada módulo es una ruta hija de este layout
    // y una pestaña en `layouts/tourist-layout/tourist-nav.ts` (ahí están los pasos).
    path: '',
    loadComponent: () =>
      import('@layouts/tourist-layout/tourist-layout').then((m) => m.TouristLayout),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'explore' },
      {
        // Módulo Explorar: T01 Inicio modo visitante + T02 Permiso de ubicación.
        path: 'explore',
        title: 'Explorar · TURIPAT',
        loadComponent: () =>
          import('./explore/pages/explore-page/explore-page').then((m) => m.ExplorePage),
      },
      {
        // T03 → T13 → T04: horario e intereses, rutas sugeridas y guardar la elegida.
        path: 'plan',
        title: 'Arma tu ruta · TURIPAT',
        loadComponent: () =>
          import('./preferences/pages/plan-page/plan-page').then((m) => m.PlanPage),
      },
      {
        path: 'route',
        title: 'Ruta · TURIPAT',
        loadChildren: () => import('./itinerary/itinerary.routes').then((m) => m.ITINERARY_ROUTES),
      },
      {
        path: 'profile',
        title: 'Perfil · TURIPAT',
        loadComponent: () =>
          import('./profile/pages/profile-page/profile-page').then((m) => m.ProfilePage),
      },
      {
        path: 'history',
        title: 'Mis itinerarios · TURIPAT',
        loadChildren: () => import('./history/history.routes').then((m) => m.HISTORY_ROUTES),
      },
      {
        // T07 Ficha del lugar (mockup 10): se abre al tocar un lugar de «Cerca de ti» en Explorar.
        path: 'place/:id',
        title: 'Lugar · TURIPAT',
        loadComponent: () =>
          import('./places/pages/place-detail-page/place-detail-page').then((m) => m.PlaceDetailPage),
      },
    ],
  },
];
