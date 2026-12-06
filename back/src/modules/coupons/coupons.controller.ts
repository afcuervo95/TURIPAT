import type { RequestHandler } from 'express';
import type { ObjectId } from '../../common/db/collection';
import { sendSuccess } from '../../common/utils/response';
import type { RedeemCouponInput, RedemptionsQuery, ValidateCouponInput } from './coupons.schema';
import { listCouponRedemptions, redeemCoupon, validateCoupon } from './coupons.service';

/** M07 · Validar el código del cupón antes de dar el descuento (mockup 29/30/39). */
export const postValidateCoupon: RequestHandler = async (req, res) => {
  const { code } = req.body as ValidateCouponInput;
  sendSuccess(res, await validateCoupon(req.user?.accountId as ObjectId, code));
};

/** M07 · «Marcar como redimido» (RF-20). */
export const postRedeemCoupon: RequestHandler = async (req, res) => {
  const { code, channel } = req.body as RedeemCouponInput;
  sendSuccess(res, await redeemCoupon(req.user?.accountId as ObjectId, code, channel));
};

/** M07 · «Canjes recientes» (mockup 30/39). */
export const getCouponRedemptions: RequestHandler = async (req, res) => {
  const { limit } = req.query as unknown as RedemptionsQuery;
  sendSuccess(res, await listCouponRedemptions(req.user?.accountId as ObjectId, limit));
};
