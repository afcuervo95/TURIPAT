import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthStore } from '@core/services/auth.store';
import { ConfirmService, LOGOUT_CONFIRMATION } from '@core/services/confirm';
import { Icon } from '@shared/ui/icon/icon';
import { MerchantNavItem } from '../merchant-nav';

/**
 * Navegación del panel en móvil (< 768 px, mockup M03): barra superior con la marca y el menú de la
 * cuenta, y barra de pestañas abajo con los módulos. En tableta y escritorio se oculta (hay sidebar).
 */
@Component({
  selector: 'app-merchant-mobile-nav',
  imports: [RouterLink, RouterLinkActive, Icon],
  templateUrl: './merchant-mobile-nav.html',
  host: { class: 'block md:hidden', '(document:keydown.escape)': 'menuOpen.set(false)' },
})
export class MerchantMobileNav {
  private readonly auth = inject(AuthStore);
  private readonly confirm = inject(ConfirmService);

  readonly items = input.required<readonly MerchantNavItem[]>();

  /** Subtítulo bajo el nombre de la cuenta. Por defecto, el del panel del comercio. */
  readonly brandSubtitle = input('Panel de comercio');

  /** Cuenta mostrada (p. ej. la del administrador). Si se omite, la de la sesión. */
  readonly accountDisplay = input<{ name: string; email: string } | null | undefined>(undefined);

  protected readonly account = computed(() =>
    this.accountDisplay() !== undefined ? this.accountDisplay() : this.auth.account(),
  );
  protected readonly menuOpen = signal(false);

  protected async logout(): Promise<void> {
    this.menuOpen.set(false);
    if (await this.confirm.ask(LOGOUT_CONFIRMATION)) this.auth.logout().subscribe();
  }
}
