import type { ObjectId } from '../../common/db/collection';

export type CouponStatus = 'issued' | 'redeemed' | 'expired' | 'voided';
export type CouponRedemptionChannel = 'manual' | 'scan';

/** Documento de `coupons` (sin `_id`: lo añade `Stored<T>`). Espeja `src/database/schema/coupons.ts`. */
export interface Coupon {
  code: string;
  promotionId: ObjectId;
  placeId: ObjectId;
  /** Dueño del cupón: la cuenta del turista que lo tiene (R13). */
  ownerId: ObjectId;
  status: CouponStatus;
  issuedAt: Date;
  issueDay: string;
  expiresAt: Date;
  redeemedAt: Date | null;
  redeemedById: ObjectId | null;
  redemptionChannel: CouponRedemptionChannel | null;
  itineraryId: ObjectId | null;
  createdAt: Date;
}

/** Cupón como lo ve el comerciante al validarlo (mockups 29/30/39). */
export interface MerchantCouponDto {
  code: string;
  promotionTitle: string;
  status: CouponStatus;
  issuedAt: Date;
  expiresAt: Date;
  redeemedAt: Date | null;
}

/** Fila de «Canjes recientes» (mockups 30/39). */
export interface CouponRedemptionItemDto {
  code: string;
  promotionTitle: string;
  /** Estado que pinta el badge: «Redimido», «Vencido» o «Anulado». */
  status: 'redeemed' | 'expired' | 'voided';
  /** Cuándo ocurrió: el canje si lo hubo, si no el vencimiento. */
  at: Date;
}
