/** Tipo de descuento de una promoción (contrato `promotions`). */
export type PromotionDiscountType = 'percentage' | 'amount' | 'product' | 'other';

/**
 * Cupones disponibles de la promoción; `null` = sin límite. `perDay` y `total` son cuotas del
 * negocio: la regla de «1 cupón por turista y lugar» vive en `coupons`, no aquí.
 */
export interface PromotionLimit {
  readonly perDay: number | null;
  readonly total: number | null;
}

/**
 * Promoción vigente de un lugar (`GET /api/v1/promotions?placeId=`, mockup 10 · T07). No trae el
 * código del cupón: ese solo se obtiene al reclamarlo y esta vista no lo reclama.
 */
export interface PromotionBrief {
  readonly id: string;
  readonly title: string;
  readonly discountType: PromotionDiscountType;
  readonly value: number | null;
  /** Instante ISO 8601 (UTC) en que vence la promoción. */
  readonly expiresAt: string;
  readonly limit: PromotionLimit;
}
