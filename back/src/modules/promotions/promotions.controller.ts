import type { RequestHandler } from 'express';
import { sendSuccess } from '../../common/utils/response';
import { toObjectId } from '../../common/schemas/object-id';
import type { ListPromotionsQuery } from './promotions.schema';
import { listPlacePromotions } from './promotions.service';

export const getPromotions: RequestHandler = async (req, res) => {
  const { placeId } = req.query as unknown as ListPromotionsQuery;
  sendSuccess(res, await listPlacePromotions(toObjectId(placeId)));
};
