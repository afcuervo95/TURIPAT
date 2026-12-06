import { getCollection, type ObjectId, type Stored } from '../../common/db/collection';
import { AppError } from '../../common/errors/app-error';
import type { Place } from '../places/places.model';
import type { Promotion } from '../promotions/promotions.model';
import type {
  Coupon,
  CouponRedemptionChannel,
  CouponRedemptionItemDto,
  CouponStatus,
  MerchantCouponDto,
} from './coupons.model';

const coupons = () => getCollection<Coupon>('coupons');
const places = () => getCollection<Place>('places');
const promotions = () => getCollection<Promotion>('promotions');

/**
 * El código se dicta en la caja: «cer-7k4m-29» y «CER 7K4M 29» son el mismo cupón.
 * La colección guarda el código canónico (`^[A-Z0-9]{6,16}$`, sin guiones ni confundibles).
 */
export const normalizeCouponCode = (raw: string): string =>
  raw.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** El local del comerciante (sale de la sesión, igual que `/merchant/place`). */
const resolveOwnPlace = async (accountId: ObjectId): Promise<Stored<Place>> => {
  const place = await places().findOne({ ownerId: accountId, deletedAt: null });
  if (!place) {
    throw AppError.conflict('Primero registra tu local en «Mi negocio»');
  }
  return place;
};

const promotionTitle = async (promotionId: ObjectId): Promise<string> => {
  const promotion = await promotions().findOne({ _id: promotionId });
  return promotion?.title ?? 'Promoción';
};

/** Un cupón `issued` ya vencido cuenta como `expired` (y se deja constancia en la BD). */
const effectiveStatus = (coupon: Stored<Coupon>): CouponStatus =>
  coupon.status === 'issued' && coupon.expiresAt.getTime() <= Date.now() ? 'expired' : coupon.status;

const expireIfNeeded = async (coupon: Stored<Coupon>): Promise<void> => {
  if (effectiveStatus(coupon) === 'expired' && coupon.status === 'issued') {
    await coupons().updateOne({ _id: coupon._id }, { $set: { status: 'expired' } });
  }
};

/** Busca el código y comprueba que sea del local del comerciante de la sesión. */
const findOwnCoupon = async (
  accountId: ObjectId,
  rawCode: string,
): Promise<Stored<Coupon>> => {
  const place = await resolveOwnPlace(accountId);
  const code = normalizeCouponCode(rawCode);
  const coupon = code ? await coupons().findOne({ code }) : null;
  if (!coupon) {
    throw AppError.notFound('No encontramos ese código');
  }
  if (!coupon.placeId.equals(place._id)) {
    throw AppError.forbidden('Este cupón no es de este local');
  }
  await expireIfNeeded(coupon);
  return coupon;
};

/** Reglas del cajero: solo se puede validar o canjear un cupón `issued` vigente. */
const assertRedeemable = (coupon: Stored<Coupon>): void => {
  switch (effectiveStatus(coupon)) {
    case 'redeemed':
      throw new AppError(409, 'COUPON_REDEEMED', 'Este cupón ya fue redimido');
    case 'expired':
      throw new AppError(422, 'COUPON_EXPIRED', 'Este cupón ya venció');
    case 'voided':
      throw new AppError(422, 'COUPON_VOIDED', 'Este cupón fue anulado');
    default:
      break;
  }
};

const toDto = async (coupon: Stored<Coupon>, status: CouponStatus, redeemedAt: Date | null): Promise<MerchantCouponDto> => ({
  code: coupon.code,
  promotionTitle: await promotionTitle(coupon.promotionId),
  status,
  issuedAt: coupon.issuedAt,
  expiresAt: coupon.expiresAt,
  redeemedAt,
});

/** M07 · Validar el código que muestra el turista (mockups 29/30/39). */
export const validateCoupon = async (
  accountId: ObjectId,
  rawCode: string,
): Promise<MerchantCouponDto> => {
  const coupon = await findOwnCoupon(accountId, rawCode);
  assertRedeemable(coupon);
  return toDto(coupon, 'issued', null);
};

/** M07 · «Marcar como redimido». El filtro por `issued` evita el doble canje en carrera. */
export const redeemCoupon = async (
  accountId: ObjectId,
  rawCode: string,
  channel: CouponRedemptionChannel = 'manual',
): Promise<MerchantCouponDto> => {
  const coupon = await findOwnCoupon(accountId, rawCode);
  assertRedeemable(coupon);
  const redeemedAt = new Date();
  const updated = await coupons().findOneAndUpdate(
    { _id: coupon._id, status: 'issued' },
    { $set: { status: 'redeemed', redeemedAt, redeemedById: accountId, redemptionChannel: channel } },
    { returnDocument: 'after' },
  );
  if (!updated) {
    throw new AppError(409, 'COUPON_REDEEMED', 'Este cupón ya fue redimido');
  }
  return toDto(updated, 'redeemed', redeemedAt);
};

/** M07 · «Canjes recientes» (mockups 30/39): redimidos y vencidos, del local de la sesión. */
export const listCouponRedemptions = async (
  accountId: ObjectId,
  limit = 10,
): Promise<CouponRedemptionItemDto[]> => {
  const place = await resolveOwnPlace(accountId);
  // Deja con badge «Vencido» los cupones que pasaron su fecha sin canjearse.
  await coupons().updateMany(
    { placeId: place._id, status: 'issued', expiresAt: { $lte: new Date() } },
    { $set: { status: 'expired' } },
  );
  const rows = await coupons()
    .find({ placeId: place._id, status: { $in: ['redeemed', 'expired', 'voided'] } })
    .sort({ issuedAt: -1 })
    .limit(limit)
    .toArray();

  const titles = new Map<string, string>();
  const found = await promotions()
    .find({ _id: { $in: rows.map((row) => row.promotionId) } })
    .toArray();
  for (const promotion of found) {
    titles.set(promotion._id.toHexString(), promotion.title);
  }

  return rows.map((row) => ({
    code: row.code,
    promotionTitle: titles.get(row.promotionId.toHexString()) ?? 'Promoción',
    status: row.status as 'redeemed' | 'expired' | 'voided',
    at: row.redeemedAt ?? row.expiresAt,
  }));
};
