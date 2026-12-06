import { IconName } from '@shared/ui/icon/icon';

export interface MerchantNavItem {
  /** Nombre completo: menú lateral expandido, lectores de pantalla y barra de pestañas. */
  label: string;
  /** Nombre corto: riel de tableta / menú colapsado (cabe en 80 px). */
  shortLabel: string;
  /** URL absoluta de la página del módulo. */
  route: string;
  icon: IconName;
}

/**
 * Módulos del panel del comercio. El menú lateral (escritorio, tableta) y la barra de pestañas (móvil)
 * se arman solos con esta lista.
 *
 * Para agregar un módulo:
 *  1. Crea su página en `features/merchant/<modulo>/pages/` (un componente con su `.html`).
 *  2. Regístrala como ruta hija del layout en `features/merchant/merchant.routes.ts`.
 *  3. Agrega aquí su entrada, siguiendo el orden del mockup M03. El ícono ya existe en `shared/ui/icon`.
 *
 * Pendientes del mockup M03 (misma forma que Resumen, Mi negocio y Código QR, que ya están armados):
 *   Promociones  → { label: 'Promociones',   shortLabel: 'Promos',   route: '/merchant/promotions', icon: 'ticket' }
 *   Canjear      → { label: 'Canjear cupón', shortLabel: 'Canjear',  route: '/merchant/redeem',     icon: 'scan'   }
 *   Analíticas   → { label: 'Analíticas',    shortLabel: 'Datos',    route: '/merchant/analytics',  icon: 'chart'  }
 */
export const MERCHANT_NAV_ITEMS: readonly MerchantNavItem[] = [
  { label: 'Resumen', shortLabel: 'Resumen', route: '/merchant/dashboard', icon: 'home' },
  // Ejemplo de módulo (página: features/merchant/profile). Reemplazar por el perfil real.
  { label: 'Mi negocio', shortLabel: 'Negocio', route: '/merchant/profile', icon: 'store' },
  // M05 · mockups 25 y 26 (features/merchant/qr).
  { label: 'Código QR', shortLabel: 'QR', route: '/merchant/qr', icon: 'qr' },
  {
    label: 'Canjear cupón',
    shortLabel: 'Canjear',
    route: '/merchant/redeem',
    icon: 'scan',
  },
];
