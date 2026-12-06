import { z } from 'zod';

/**
 * El código se dicta en voz alta en la caja, así que se acepta con guiones o espacios
 * («CER-7K4M-29», «cer 7k4m 29») y el servicio lo normaliza antes de buscarlo.
 */
export const couponCodeInput = z
  .string()
  .trim()
  .min(1, 'Escribe el código del cupón')
  .max(40, 'El código es demasiado largo');

export const validateCouponSchema = z.object({ code: couponCodeInput }).strict();

export const redeemCouponSchema = z
  .object({
    code: couponCodeInput,
    /** Cómo se canjeó: a mano o escaneando el QR (RF-20). */
    channel: z.enum(['manual', 'scan']).optional(),
  })
  .strict();

export const redemptionsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).optional(),
});

export type ValidateCouponInput = z.infer<typeof validateCouponSchema>;
export type RedeemCouponInput = z.infer<typeof redeemCouponSchema>;
export type RedemptionsQuery = z.infer<typeof redemptionsQuerySchema>;
