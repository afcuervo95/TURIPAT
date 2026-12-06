import { Router } from 'express';
import { authenticate } from '../../common/middlewares/authenticate';
import { authorize } from '../../common/middlewares/authorize';
import { validate } from '../../common/middlewares/validate';
import {
  getCouponRedemptions,
  postRedeemCoupon,
  postValidateCoupon,
} from './coupons.controller';
import { redemptionsQuerySchema, redeemCouponSchema, validateCouponSchema } from './coupons.schema';

export const couponsRouter = Router();

const merchantOnly = [authenticate, authorize('merchant')];

/**
 * @openapi
 * /merchant/coupons/validate:
 *   post:
 *     tags: [Coupons]
 *     summary: Validar el código de un cupón en caja (M07 · RF-20)
 *     description: >-
 *       Comprueba que el código exista, sea del local del comerciante de la sesión y
 *       esté vigente sin canjear. El código se acepta con guiones o espacios
 *       («CER-7K4M-29»). Si el cupón no pasa las reglas, responde 404/403/409/422 con
 *       `error.code` `COUPON_NOT_FOUND`, `COUPON_NOT_MINE`, `COUPON_REDEEMED`,
 *       `COUPON_EXPIRED` o `COUPON_VOIDED`.
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [code]
 *             properties:
 *               code: { type: string, example: CER-7K4M-29 }
 *     responses:
 *       '200':
 *         description: Cupón válido (listo para «Marcar como redimido»)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data: { $ref: '#/components/schemas/MerchantCoupon' }
 *       '400': { description: Falta el código, content: { application/json: { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }
 *       '401': { description: Sin sesión de comerciante, content: { application/json: { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }
 *       '404': { description: No existe el código, content: { application/json: { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }
 */
couponsRouter.post(
  '/merchant/coupons/validate',
  ...merchantOnly,
  validate({ body: validateCouponSchema }),
  postValidateCoupon,
);

/**
 * @openapi
 * /merchant/coupons/redeem:
 *   post:
 *     tags: [Coupons]
 *     summary: Marcar un cupón como redimido (M07 · RF-20)
 *     description: >-
 *       Canjea un cupón vigente del local de la sesión. No se puede volver a usar
 *       (mismos errores de `validate`; si otro cajero lo redimió primero, 409).
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [code]
 *             properties:
 *               code: { type: string, example: CER-7K4M-29 }
 *               channel: { type: string, enum: [manual, scan], example: manual }
 *     responses:
 *       '200':
 *         description: Cupón redimido
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data: { $ref: '#/components/schemas/MerchantCoupon' }
 *       '409': { description: Ya fue redimido, content: { application/json: { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }
 *       '422': { description: Vencido o anulado, content: { application/json: { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }
 */
couponsRouter.post(
  '/merchant/coupons/redeem',
  ...merchantOnly,
  validate({ body: redeemCouponSchema }),
  postRedeemCoupon,
);

/**
 * @openapi
 * /merchant/coupons/redemptions:
 *   get:
 *     tags: [Coupons]
 *     summary: Canjes recientes del local (M07 · mockups 30/39)
 *     description: >-
 *       Cupones redimidos y vencidos del local de la sesión, del más reciente al más
 *       antiguo. `at` es el canje si lo hubo, si no el vencimiento.
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema: { type: integer, minimum: 1, maximum: 50, default: 10 }
 *     responses:
 *       '200':
 *         description: Lista (puede ser vacía)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/CouponRedemptionItem' }
 */
couponsRouter.get(
  '/merchant/coupons/redemptions',
  ...merchantOnly,
  validate({ query: redemptionsQuerySchema }),
  getCouponRedemptions,
);
