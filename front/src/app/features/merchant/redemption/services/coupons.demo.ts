import { CouponRedemptionItem, MerchantCoupon } from '../models/coupon.model';

const now = Date.now();
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/**
 * Datos de prueba de M07 (Mockups 29/30/39). Solo se usan como respaldo cuando el
 * back no responde: la pantalla nunca queda en blanco (seguridad para la demo).
 */
export const COUPON_DEMO: MerchantCoupon = {
  code: 'CER7K4M29',
  promotionTitle: '10% en artesanías',
  status: 'issued',
  issuedAt: new Date(now - 2 * HOUR).toISOString(),
  expiresAt: new Date(now + 5 * DAY).toISOString(),
  redeemedAt: null,
};

export const REDEMPTIONS_DEMO: CouponRedemptionItem[] = [
  {
    code: 'ARTES10A2',
    promotionTitle: '10% en artesanías',
    status: 'redeemed',
    at: new Date(now - 4 * HOUR).toISOString(),
  },
  {
    code: 'PINTA2X11',
    promotionTitle: 'Pinta tu pieza, 2x1',
    status: 'redeemed',
    at: new Date(now - 5 * HOUR).toISOString(),
  },
  {
    code: 'ARTES10A3',
    promotionTitle: '10% en artesanías',
    status: 'redeemed',
    at: new Date(now - 28 * HOUR).toISOString(),
  },
  {
    code: 'PINTA2X12',
    promotionTitle: 'Pinta tu pieza, 2x1',
    status: 'expired',
    at: new Date(now - 27 * HOUR).toISOString(),
  },
  {
    code: 'ARTES10A4',
    promotionTitle: '10% en artesanías',
    status: 'redeemed',
    at: new Date(now - 31 * HOUR).toISOString(),
  },
];
