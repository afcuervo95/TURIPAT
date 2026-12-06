import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthStore } from '@core/services/auth.store';
import { ConfirmService, LOGOUT_CONFIRMATION } from '@core/services/confirm';
import { StorageService } from '@core/services/storage';
import { Icon } from '@shared/ui/icon/icon';
import { MerchantNavItem } from '../merchant-nav';

export const SIDEBAR_COLLAPSED_KEY = 'turipat.sidebar.collapsed';

/**
 * Menú lateral del panel del comercio (mockup M03), visible desde 768 px.
 * - Escritorio (≥ 1200): expandido (240 px) o colapsado a riel (96 px) con el botón de la orilla; la
 *   elección se recuerda en este navegador.
 * - Tableta (768–1199): siempre riel de 96 px (íconos con nombre corto), sin botón.
 * Los estilos de «expandido» cuelgan del atributo `data-full` del `<aside>` (grupo `side`).
 */
@Component({
  selector: 'app-merchant-sidebar',
  imports: [RouterLink, RouterLinkActive, Icon],
  templateUrl: './merchant-sidebar.html',
  host: { class: 'hidden md:flex' },
})
export class MerchantSidebar {
  private readonly auth = inject(AuthStore);
  private readonly storage = inject(StorageService);
  private readonly confirm = inject(ConfirmService);

  readonly items = input.required<readonly MerchantNavItem[]>();

  /** Subtítulo de la marca. Por defecto, el del panel del comercio. */
  readonly brandSubtitle = input('Comercios');

  /** Cuenta mostrada al pie (p. ej. la del administrador). Si se omite, la de la sesión. */
  readonly accountDisplay = input<{ name: string; email: string } | null | undefined>(undefined);

  protected readonly account = computed(() =>
    this.accountDisplay() !== undefined ? this.accountDisplay() : this.auth.account(),
  );
  protected readonly collapsed = signal(this.storage.get(SIDEBAR_COLLAPSED_KEY) === '1');

  protected toggle(): void {
    this.collapsed.update((value) => !value);
    this.storage.set(SIDEBAR_COLLAPSED_KEY, this.collapsed() ? '1' : '0');
  }

  protected async logout(): Promise<void> {
    if (await this.confirm.ask(LOGOUT_CONFIRMATION)) this.auth.logout().subscribe();
  }
}
