import { Component, input } from '@angular/core';
import { Icon } from '@shared/ui/icon/icon';

const BENEFITS = [
  'Aparece en las rutas de turistas que buscan algo auténtico.',
  'Tu perfil, tu código QR y tus promociones en un solo lugar.',
  'Gratis por ahora. Tu cuenta se activa al instante.',
] as const;

/** Los tres beneficios de registrarse. `compact` es la versión de la tarjeta en tableta (14 px, más junta). */
@Component({
  selector: 'app-benefit-list',
  imports: [Icon],
  templateUrl: './benefit-list.html',
})
export class BenefitList {
  readonly compact = input(false);
  protected readonly benefits = BENEFITS;
}
