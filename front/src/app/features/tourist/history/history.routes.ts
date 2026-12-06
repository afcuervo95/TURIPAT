import { Routes } from '@angular/router';

/** Rutas de la feature «itinerarios guardados» (paquete 3 · TP-71). */
export const HISTORY_ROUTES: Routes = [
  {
    path: '',
    title: 'Mis itinerarios · TURIPAT',
    loadComponent: () =>
      import('./pages/my-itineraries-page/my-itineraries-page').then((m) => m.MyItinerariesPage),
  },
];
