import { Location } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TOURIST_HOME_URL } from '@core/config/routes.config';
import { AuthScene } from '@layouts/merchant-auth-layout/auth-scene/auth-scene';
import { Icon } from '@shared/ui/icon/icon';

/**
 * Cascarón de las pantallas de cuenta del turista (crear cuenta T11 e iniciar sesión). Móvil: tal cual el
 * mockup 15. Desde tableta (≥ 768): fondo de tejido con la ilustración y tarjeta centrada de 480 px, como el
 * ingreso del comercio. Pone el encabezado, el banner (solo móvil), el título y el texto; el formulario y los
 * enlaces se proyectan dentro.
 */
@Component({
  selector: 'app-tourist-auth-shell',
  imports: [RouterLink, AuthScene, Icon],
  templateUrl: './tourist-auth-shell.html',
})
export class TouristAuthShell {
  private readonly router = inject(Router);
  private readonly location = inject(Location);

  readonly title = input.required<string>();
  readonly description = input.required<string>();

  protected back(): void {
    // Sin historial (se abrió la URL directo) vuelve al inicio del turista.
    if (window.history.length > 1) this.location.back();
    else void this.router.navigateByUrl(TOURIST_HOME_URL);
  }
}
