import type { mongo } from 'mongoose';
import { getCollection, type ObjectId, type Stored } from '../../common/db/collection';
import type { Promotion, PromotionBriefDto } from './promotions.model';

const promotions = () => getCollection<Promotion>('promotions');

const toBriefDto = (promotion: Stored<Promotion>): PromotionBriefDto => ({
  _id: promotion._id.toHexString(),
  title: promotion.title,
  discountType: promotion.discountType,
  value: promotion.value,
  expiresAt: promotion.validity.to,
  limit: {
    perDay: promotion.limit.perDay,
    total: promotion.limit.total,
  },
});

/** Lista promociones activas y vigentes de un lugar, ordenadas por vencimiento. */
export const listPlacePromotions = async (placeId: ObjectId): Promise<PromotionBriefDto[]> => {
  const now = new Date();
  const filter: mongo.Filter<Stored<Promotion>> = {
    placeId,
    status: 'active',
    'validity.from': { $lte: now },
    'validity.to': { $gte: now },
  };

  const found = await promotions()
    .find(filter, {
      projection: {
        title: 1,
        discountType: 1,
        value: 1,
        'validity.to': 1,
        limit: 1,
      },
    })
    .sort({ 'validity.to': 1 })
    .toArray();

  return found.map(toBriefDto);
};
