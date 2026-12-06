import { MerchantNavItem } from '@layouts/merchant-layout/merchant-nav';

/**
 * Módulos del panel de administración (Mockups 41–46 · RF-26). El menú lateral
 * y la barra de pestañas se arman solos con esta lista (misma forma que los
 * módulos del panel del comercio).
 *
 * Pendientes de otros paquetes (agregar cuando existan sus páginas, siguiendo
 * la forma de MERCHANT_NAV_ITEMS):
 *   Comercios            → { label: 'Comercios',           shortLabel: 'Comercios', route: '/admin/comercios', icon: 'store'  }
 *   Seguridad y sesiones → { label: 'Seguridad y sesiones', shortLabel: 'Seguridad', route: '/admin/seguridad', icon: 'shield' }
 */
export const ADMIN_NAV_ITEMS: readonly MerchantNavItem[] = [
  { label: 'Categorías', shortLabel: 'Categorías', route: '/admin/categorias', icon: 'grid' },
  { label: 'Sitios patrimoniales', shortLabel: 'Sitios', route: '/admin/sitios', icon: 'pin' },
];
