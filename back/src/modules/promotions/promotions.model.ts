import type { ObjectId } from '../../common/db/collection';

export type PromotionDiscountType = 'percentage' | 'amount' | 'product' | 'other';
export type PromotionStatus = 'draft' | 'active' | 'paused' | 'finished';

export interface PromotionLimit {
  perDay: number | null;
  total: number | null;
}

/** Documento de `promotions` (sin `_id`: lo añade `Stored<T>`). */
export interface Promotion {
  placeId: ObjectId;
  ownerId: ObjectId;
  title: string;
  description: string;
  terms?: string;
  discountType: PromotionDiscountType;
  value: number | null;
  currency: string;
  validity: { from: Date; to: Date };
  limit: PromotionLimit;
  status: PromotionStatus;
  imageUrl?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Proyección pública para el bloque de promociones de T07 (contrato §8.0). */
export interface PromotionBriefDto {
  _id: string;
  title: string;
  discountType: PromotionDiscountType;
  value: number | null;
  expiresAt: Date;
  limit: PromotionLimit;
}
