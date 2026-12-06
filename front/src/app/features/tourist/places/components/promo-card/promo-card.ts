import { Component, computed, input } from '@angular/core';
import { PromotionBrief } from '@core/models/promotion.model';
import { Icon } from '@shared/ui/icon/icon';

/** «Vence el 31 de octubre» (mockup 10): fecha larga en español, sin la hora. */
const EXPIRY_FORMATTER = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long' });

/**
 * Tarjeta de promoción vigente de la ficha del lugar (mockup 10 · T07), sin el botón
 * «Obtener cupón»: reclamar el código exige sesión y `POST /coupons`, que aún no existe.
 */
@Component({
  selector: 'app-promo-card',
  imports: [Icon],
  templateUrl: './promo-card.html',
  host: { class: 'block' },
})
export class PromoCard {
  readonly promotion = input.required<PromotionBrief>();

  protected readonly expiry = computed(
    () => `Vence el ${EXPIRY_FORMATTER.format(new Date(this.promotion().expiresAt))}`,
  );
}
