import type { RequestHandler } from 'express';
import type { ObjectId } from '../../common/db/collection';
import { sendSuccess } from '../../common/utils/response';
import { getMerchantDashboard } from './analytics.service';

/** M03 · Resumen del comercio (mockups 21, 22 y móvil). */
export const getDashboard: RequestHandler = async (req, res) => {
  sendSuccess(res, await getMerchantDashboard(req.user?.accountId as ObjectId));
};
