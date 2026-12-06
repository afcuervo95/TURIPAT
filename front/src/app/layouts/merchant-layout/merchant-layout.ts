import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MerchantMobileNav } from './merchant-mobile-nav/merchant-mobile-nav';
import { MERCHANT_NAV_ITEMS } from './merchant-nav';
import { MerchantSidebar } from './merchant-sidebar/merchant-sidebar';

/**
 * Cascarón del panel del comercio (mockup M03). Según la guía de diseño:
 * escritorio ≥ 1200 → menú lateral de 240 px (colapsable); tableta 768–1199 → riel de 96 px;
 * móvil < 768 → barra superior + barra de pestañas. Las páginas de cada módulo van en el `<router-outlet>`.
 */
@Component({
  selector: 'app-merchant-layout',
  imports: [RouterOutlet, MerchantSidebar, MerchantMobileNav],
  templateUrl: './merchant-layout.html',
})
export class MerchantLayout {
  protected readonly items = MERCHANT_NAV_ITEMS;
}
