import { IconName } from '@shared/ui/icon/icon';

export interface TouristNavItem {
  label: string;
  /** URL absoluta de la página del módulo. */
  route: string;
  icon: IconName;
}

/**
 * Pestañas de la barra inferior del turista (mockups T01, T05, T10, T12). La barra se arma sola con
 * esta lista.
 *
 * Para agregar un módulo:
 *  1. Crea su página en `features/tourist/<modulo>/pages/<modulo>-page/` (un componente con su `.html`).
 *  2. Regístrala como ruta hija del layout en `features/tourist/tourist.routes.ts`.
 *  3. Agrega aquí su entrada. Los íconos ya existen en `shared/ui/icon`.
 *
 * Pendiente del mockup (misma forma que las de abajo):
 *   Cupones → { label: 'Cupones', route: '/coupons', icon: 'ticket' }
 */
export const TOURIST_NAV_ITEMS: readonly TouristNavItem[] = [
  { label: 'Explorar', route: '/explore', icon: 'compass' },
  { label: 'Ruta', route: '/route', icon: 'route' },
  { label: 'Mis rutas', route: '/history', icon: 'history' },
  { label: 'Perfil', route: '/profile', icon: 'user' },
];
