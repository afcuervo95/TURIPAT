import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MerchantMobileNav } from '@layouts/merchant-layout/merchant-mobile-nav/merchant-mobile-nav';
import { MerchantSidebar } from '@layouts/merchant-layout/merchant-sidebar/merchant-sidebar';
import { ADMIN_NAV_ITEMS } from './admin-nav';

/**
 * Cascarón del panel de administración (Mockups 41–46). Reutiliza el menú
 * lateral y la navegación móvil del panel del comercio (un solo sistema de
 * paneles en la app), con los módulos del admin.
 */
@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, MerchantSidebar, MerchantMobileNav],
  templateUrl: './admin-layout.html',
})
export class AdminLayout {
  protected readonly items = ADMIN_NAV_ITEMS;

  /** Cuenta del panel (datos de prueba del mockup A01). */
  protected readonly account = { name: 'Equipo de plataforma', email: 'Rol: administrador' };

  /** La barra superior móvil muestra la marca del panel (mockup 43). */
  protected readonly topbarAccount = { name: 'Administración', email: 'Turismo Patrimonial' };
}
