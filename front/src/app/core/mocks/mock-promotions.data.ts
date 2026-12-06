import { PromotionBrief } from '../models/promotion.model';

/**
 * Promociones de ejemplo por lugar para `useMocks` (sin back). Los títulos son los de los
 * mockups; las fechas se fijan futuras para que siempre cuenten como vigentes.
 */
export const MOCK_PLACE_PROMOTIONS: Readonly<Record<string, readonly PromotionBrief[]>> = {
  'taller-ceramica-la-ceiba': [
    {
      id: 'promo-artesanias',
      title: '10 % en artesanías',
      discountType: 'percentage',
      value: 10,
      expiresAt: '2026-12-31T23:59:59.000Z',
      limit: { perDay: null, total: null },
    },
  ],
  'cafe-de-la-plaza': [
    {
      id: 'promo-cafe-2x1',
      title: '2x1 en café de origen',
      discountType: 'percentage',
      value: 50,
      expiresAt: '2026-12-31T23:59:59.000Z',
      limit: { perDay: 20, total: 200 },
    },
  ],
};
