import { Routes } from '@angular/router';

/** Rutas de la feature «editar la ruta» (paquete 3 · TP-71). */
export const ITINERARY_ROUTES: Routes = [
  {
    path: '',
    title: 'Mi ruta · TURIPAT',
    loadComponent: () =>
      import('./pages/itinerary-page/itinerary-page').then((m) => m.ItineraryPage),
  },
];
