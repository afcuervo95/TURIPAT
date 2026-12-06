/** Tipos de M07 «Canjear cupón» (Mockups 29/30/39) sobre los DTOs de `TURIPAT-BACK`. */

export type CouponStatus = 'issued' | 'redeemed' | 'expired' | 'voided';
export type CouponChannel = 'manual' | 'scan';

/** Cupón como lo ve el comerciante al validarlo (tarjeta «Cupón válido»). */
export interface MerchantCoupon {
  code: string;
  promotionTitle: string;
  status: CouponStatus;
  issuedAt: string;
  expiresAt: string;
  redeemedAt: string | null;
}

/** Fila de «Canjes recientes» (badge «Redimido» / «Vencido»). */
export interface CouponRedemptionItem {
  code: string;
  promotionTitle: string;
  status: 'redeemed' | 'expired' | 'voided';
  /** El canje si lo hubo, si no el vencimiento. */
  at: string;
}

/** Estados de error del cajero, con el mensaje exacto del contrato. */
export interface CouponError {
  code: 'NOT_FOUND' | 'FORBIDDEN' | 'COUPON_REDEEMED' | 'COUPON_EXPIRED' | 'COUPON_VOIDED' | string;
  message: string;
}
