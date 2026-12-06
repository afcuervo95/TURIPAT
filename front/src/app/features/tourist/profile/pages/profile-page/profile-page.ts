import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Role } from '@core/models/auth.model';
import { AuthStore } from '@core/services/auth.store';
import { ConfirmService, LOGOUT_CONFIRMATION } from '@core/services/confirm';
import { ActionButton } from '@shared/ui/action-button/action-button';
import { Badge, BadgeTone } from '@shared/ui/badge/badge';
import { OutlineButton } from '@shared/ui/outline-button/outline-button';

const ROLE_LABEL: Record<Role, string> = {
  tourist: 'Turista',
  merchant: 'Comercio',
  admin: 'Administrador',
};
const ROLE_TONE: Record<Role, BadgeTone> = { tourist: 'sea', merchant: 'brand', admin: 'neutral' };

/**
 * Pestaña «Perfil» del turista. No tiene mockup: muestra lo que el back ya entrega de la cuenta
 * (`/auth/me`) y el estado de la sesión. Con sesión: nombre, correo, tipo de cuenta y Cerrar sesión.
 * Sin sesión (visitante): explica que su ruta vive en el dispositivo y ofrece crear cuenta o iniciar sesión.
 */
@Component({
  selector: 'app-profile-page',
  imports: [RouterLink, ActionButton, Badge, OutlineButton],
  templateUrl: './profile-page.html',
  host: { class: 'flex min-h-0 flex-1 flex-col overflow-y-auto' },
})
export class ProfilePage {
  private readonly auth = inject(AuthStore);
  private readonly confirm = inject(ConfirmService);

  protected readonly account = this.auth.account;
  protected readonly initial = computed(() =>
    (this.account()?.name.trim()[0] ?? '?').toUpperCase(),
  );
  protected readonly roleLabel = computed(() => ROLE_LABEL[this.account()?.role ?? 'tourist']);
  protected readonly roleTone = computed(() => ROLE_TONE[this.account()?.role ?? 'tourist']);

  protected async logout(): Promise<void> {
    // El turista se queda en esta pantalla, que pasa sola al estado de visitante.
    if (await this.confirm.ask(LOGOUT_CONFIRMATION)) this.auth.logout().subscribe();
  }
}
