import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app';
import { bearerFor, seedTestActors, TEST_ACTOR_IDS } from '../../common/test/auth-helpers';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../../common/test/test-database';

const app = createApp();
const PLACE_BASE = '/api/v1/merchant/place';
const BASE = '/api/v1/merchant/coupons';

const merchant = TEST_ACTOR_IDS.merchant;
const otherMerchant = TEST_ACTOR_IDS.otherMerchant;

const asMerchant = bearerFor('merchant', merchant);
const asOther = bearerFor('merchant', otherMerchant);
const asTourist = bearerFor('tourist');

beforeAll(startTestDatabase, 120_000);
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);
beforeEach(seedTestActors);

const db = () => mongoose.connection.db!;
const DAY = 24 * 60 * 60 * 1000;

const seedCategory = async (): Promise<string> => {
  const { insertedId } = await db().collection('categories').insertOne({
    code: `cat-${new mongoose.Types.ObjectId().toHexString().slice(-6)}`,
    name: 'Artesanía',
    appliesTo: ['business'],
    sortOrder: 0,
    active: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return insertedId.toHexString();
};

/** El local nace por el API real: garantiza un documento válido (con QR y todo). */
const createPlace = async (auth = asMerchant): Promise<mongoose.Types.ObjectId> => {
  const categoryId = await seedCategory();
  const res = await request(app)
    .post(PLACE_BASE)
    .set('Authorization', auth)
    .send({
      name: 'Taller de cerámica La Ceiba',
      shortDescription: 'Cerámica hecha a mano desde hace tres generaciones',
      address: { line: 'Calle 20 # 7-45', city: 'Pereira' },
      location: { latitude: 4.8133, longitude: -75.6961 },
      categoryIds: [categoryId],
      openingHours: [{ weekday: 1, slots: [{ opensAt: '09:00', closesAt: '18:00' }] }],
      averageVisitMinutes: 40,
    });
  expect(res.status).toBe(201);
  return new mongoose.Types.ObjectId(res.body.data.id as string);
};

const PROMO_A = new mongoose.Types.ObjectId('657000000000000000000001');
const PROMO_B = new mongoose.Types.ObjectId('657000000000000000000002');

const promotion = (
  id: mongoose.Types.ObjectId,
  placeId: mongoose.Types.ObjectId,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> => ({
  _id: id,
  placeId,
  ownerId: merchant,
  title: '10% en artesanías',
  description: 'Descripción de prueba',
  discountType: 'percentage',
  value: 10,
  currency: 'COP',
  validity: { from: new Date(Date.now() - DAY), to: new Date(Date.now() + 10 * DAY) },
  limit: { perDay: 10, total: 100 },
  status: 'active',
  createdAt: new Date(Date.now() - DAY),
  updatedAt: new Date(Date.now() - DAY),
  ...overrides,
});

const coupon = (
  code: string,
  placeId: mongoose.Types.ObjectId,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> => ({
  code,
  promotionId: PROMO_A,
  placeId,
  // Dueño del cupón = el turista que lo tiene. Uno por cupón: R13 prohíbe dos
  // cupones vigentes del mismo turista en el mismo comercio (índice único).
  ownerId: new mongoose.Types.ObjectId(),
  status: 'issued',
  issuedAt: new Date(Date.now() - 60_000),
  issueDay: '2026-11-23',
  expiresAt: new Date(Date.now() + 5 * DAY),
  redeemedAt: null,
  redeemedById: null,
  redemptionChannel: null,
  itineraryId: null,
  createdAt: new Date(Date.now() - 60_000),
  ...overrides,
});

const insertCoupons = (...docs: Record<string, unknown>[]) =>
  db().collection('coupons').insertMany(docs);

describe('POST /api/v1/merchant/coupons/validate (M07 · mockups 29/30/39)', () => {
  it('valida un cupón vigente del local con el título de la promoción', async () => {
    const placeId = await createPlace();
    await db().collection('promotions').insertOne(promotion(PROMO_A, placeId));
    await insertCoupons(coupon('CER7K4M29', placeId));

    const res = await request(app)
      .post(`${BASE}/validate`)
      .set('Authorization', asMerchant)
      .send({ code: 'CER7K4M29' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      code: 'CER7K4M29',
      promotionTitle: '10% en artesanías',
      status: 'issued',
    });
    expect(res.body.data.redeemedAt).toBeNull();
  });

  it('acepta el código dictado con guiones o espacios (se normaliza)', async () => {
    const placeId = await createPlace();
    await insertCoupons(coupon('CER7K4M29', placeId));

    for (const code of ['CER-7K4M-29', 'cer 7k4m 29', ' cer7k4m29 ']) {
      const res = await request(app)
        .post(`${BASE}/validate`)
        .set('Authorization', asMerchant)
        .send({ code });
      expect(res.status, `código: ${code}`).toBe(200);
    }
  });

  it('responde 404 COUPON_NOT_FOUND con un código que no existe', async () => {
    await createPlace();

    const res = await request(app)
      .post(`${BASE}/validate`)
      .set('Authorization', asMerchant)
      .send({ code: 'NOEXIST99' });

    expect(res.status).toBe(404);
    expect(res.body.error).toMatchObject({
      code: 'NOT_FOUND',
      message: 'No encontramos ese código',
    });
  });

  it('responde 403 si el cupón es de otro local (COUPON_NOT_MINE)', async () => {
    const mine = await createPlace();
    const other = await createPlace(asOther);
    await insertCoupons(coupon('CER7K4M29', other));
    expect(mine).not.toEqual(other);

    const res = await request(app)
      .post(`${BASE}/validate`)
      .set('Authorization', asMerchant)
      .send({ code: 'CER7K4M29' });

    expect(res.status).toBe(403);
    expect(res.body.error).toMatchObject({ code: 'FORBIDDEN', message: 'Este cupón no es de este local' });
  });

  it('responde 422 COUPON_EXPIRED si ya venció y lo deja como vencido', async () => {
    const placeId = await createPlace();
    await insertCoupons(
      coupon('CER7K4M29', placeId, { expiresAt: new Date(Date.now() - DAY) }),
    );

    const res = await request(app)
      .post(`${BASE}/validate`)
      .set('Authorization', asMerchant)
      .send({ code: 'CER7K4M29' });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('COUPON_EXPIRED');
    expect(res.body.error.message).toBe('Este cupón ya venció');
    const stored = await db().collection('coupons').findOne({ code: 'CER7K4M29' });
    expect(stored?.status).toBe('expired');
  });

  it('responde 409 COUPON_REDEEMED si ya fue canjeado', async () => {
    const placeId = await createPlace();
    await insertCoupons(
      coupon('CER7K4M29', placeId, {
        status: 'redeemed',
        redeemedAt: new Date(),
        redeemedById: merchant,
        redemptionChannel: 'manual',
      }),
    );

    const res = await request(app)
      .post(`${BASE}/validate`)
      .set('Authorization', asMerchant)
      .send({ code: 'CER7K4M29' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('COUPON_REDEEMED');
    expect(res.body.error.message).toBe('Este cupón ya fue redimido');
  });

  it('exige sesión de comerciante (401 sin token, 403 como turista)', async () => {
    const placeId = await createPlace();
    await insertCoupons(coupon('CER7K4M29', placeId));

    const anon = await request(app).post(`${BASE}/validate`).send({ code: 'CER7K4M29' });
    expect(anon.status).toBe(401);

    const tourist = await request(app)
      .post(`${BASE}/validate`)
      .set('Authorization', asTourist)
      .send({ code: 'CER7K4M29' });
    expect(tourist.status).toBe(403);
  });
});

describe('POST /api/v1/merchant/coupons/redeem (M07 · «Marcar como redimido»)', () => {
  it('canjea un cupón vigente y registra quién, cuándo y cómo', async () => {
    const placeId = await createPlace();
    await db().collection('promotions').insertOne(promotion(PROMO_A, placeId));
    await insertCoupons(coupon('CER7K4M29', placeId));

    const res = await request(app)
      .post(`${BASE}/redeem`)
      .set('Authorization', asMerchant)
      .send({ code: 'CER-7K4M-29' });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      code: 'CER7K4M29',
      promotionTitle: '10% en artesanías',
      status: 'redeemed',
    });
    expect(res.body.data.redeemedAt).not.toBeNull();

    const stored = await db().collection('coupons').findOne({ code: 'CER7K4M29' });
    expect(stored?.status).toBe('redeemed');
    expect(String(stored?.redeemedById)).toBe(merchant.toHexString());
    expect(stored?.redemptionChannel).toBe('manual');
    expect(stored?.redeemedAt).toBeInstanceOf(Date);
  });

  it('registra el canal scan cuando se canjea escaneando el QR', async () => {
    const placeId = await createPlace();
    await insertCoupons(coupon('CER7K4M29', placeId));

    const res = await request(app)
      .post(`${BASE}/redeem`)
      .set('Authorization', asMerchant)
      .send({ code: 'CER7K4M29', channel: 'scan' });

    expect(res.status).toBe(200);
    const stored = await db().collection('coupons').findOne({ code: 'CER7K4M29' });
    expect(stored?.redemptionChannel).toBe('scan');
  });

  it('no permite el doble canje (el segundo intento responde 409)', async () => {
    const placeId = await createPlace();
    await insertCoupons(coupon('CER7K4M29', placeId));

    const first = await request(app)
      .post(`${BASE}/redeem`)
      .set('Authorization', asMerchant)
      .send({ code: 'CER7K4M29' });
    expect(first.status).toBe(200);

    const second = await request(app)
      .post(`${BASE}/redeem`)
      .set('Authorization', asMerchant)
      .send({ code: 'CER7K4M29' });
    expect(second.status).toBe(409);
    expect(second.body.error.code).toBe('COUPON_REDEEMED');
  });

  it('no canjea cupones vencidos ni anulados (422)', async () => {
    const placeId = await createPlace();
    await insertCoupons(
      coupon('VENCID01', placeId, { expiresAt: new Date(Date.now() - DAY) }),
      coupon('ANULAD01', placeId, { status: 'voided' }),
    );

    for (const [code, error] of [
      ['VENCID01', 'COUPON_EXPIRED'],
      ['ANULAD01', 'COUPON_VOIDED'],
    ]) {
      const res = await request(app)
        .post(`${BASE}/redeem`)
        .set('Authorization', asMerchant)
        .send({ code });
      expect(res.status, `código: ${code}`).toBe(422);
      expect(res.body.error.code).toBe(error);
    }
  });

  it('responde 409 COUPON_REDEEMED si otro cajero lo redimió primero', async () => {
    const placeId = await createPlace();
    await insertCoupons(coupon('CER7K4M29', placeId));
    await db()
      .collection('coupons')
      .updateOne(
        { code: 'CER7K4M29' },
        {
          $set: {
            status: 'redeemed',
            redeemedAt: new Date(),
            redeemedById: otherMerchant,
            redemptionChannel: 'scan',
          },
        },
      );

    const res = await request(app)
      .post(`${BASE}/redeem`)
      .set('Authorization', asMerchant)
      .send({ code: 'CER7K4M29' });

    expect(res.status).toBe(409);
  });
});

describe('GET /api/v1/merchant/coupons/redemptions (M07 · «Canjes recientes»)', () => {
  it('lista redimidos y vencidos con su título y fecha, del más reciente al más antiguo', async () => {
    const placeId = await createPlace();
    await db().collection('promotions').insertMany([
      promotion(PROMO_A, placeId),
      promotion(PROMO_B, placeId, { title: 'Pinta tu pieza, 2x1' }),
    ]);
    await insertCoupons(
      coupon('CER7K4M29', placeId, {
        issuedAt: new Date('2026-11-23T10:58:00'),
        status: 'redeemed',
        redeemedAt: new Date('2026-11-23T10:58:00'),
        redeemedById: merchant,
        redemptionChannel: 'manual',
      }),
      coupon('PINTA2X1', placeId, {
        promotionId: PROMO_B,
        issuedAt: new Date('2026-11-23T10:15:00'),
        status: 'redeemed',
        redeemedAt: new Date('2026-11-23T10:15:00'),
        redeemedById: merchant,
        redemptionChannel: 'scan',
      }),
      coupon('VENCID01', placeId, {
        promotionId: PROMO_B,
        issuedAt: new Date('2026-11-22T15:05:00'),
        status: 'expired',
        expiresAt: new Date('2026-11-23T03:05:00'),
      }),
    );

    const res = await request(app)
      .get(`${BASE}/redemptions`)
      .set('Authorization', asMerchant);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(3);
    expect(res.body.data[0]).toMatchObject({
      code: 'CER7K4M29',
      promotionTitle: '10% en artesanías',
      status: 'redeemed',
    });
    expect(res.body.data[1]).toMatchObject({ code: 'PINTA2X1', promotionTitle: 'Pinta tu pieza, 2x1' });
    expect(res.body.data[2]).toMatchObject({ code: 'VENCID01', status: 'expired' });
    // El instante que se muestra: el canje si lo hubo, si no el vencimiento.
    expect(new Date(res.body.data[0].at).toISOString()).toBe(new Date('2026-11-23T10:58:00').toISOString());
    expect(new Date(res.body.data[2].at).toISOString()).toBe(new Date('2026-11-23T03:05:00').toISOString());
  });

  it('no muestra los cupones vigentes sin canjear y marca como vencidos los pasados de fecha', async () => {
    const placeId = await createPlace();
    await insertCoupons(
      coupon('VIGENT01', placeId, { expiresAt: new Date(Date.now() + 5 * DAY) }),
      coupon('VENCID01', placeId, { issuedAt: new Date(Date.now() - 3 * DAY), expiresAt: new Date(Date.now() - DAY) }),
    );

    const res = await request(app)
      .get(`${BASE}/redemptions`)
      .set('Authorization', asMerchant);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0]).toMatchObject({ code: 'VENCID01', status: 'expired' });
    const stored = await db().collection('coupons').findOne({ code: 'VENCID01' });
    expect(stored?.status).toBe('expired');
  });

  it('respeta el límite y solo mira el local de la sesión', async () => {
    const mine = await createPlace();
    const other = await createPlace(asOther);
    await insertCoupons(
      coupon('MIO000001', mine, { status: 'redeemed', redeemedAt: new Date(), redeemedById: merchant }),
      coupon('MIO000002', mine, {
        issuedAt: new Date(Date.now() - 2 * 60_000),
        status: 'redeemed',
        redeemedAt: new Date(Date.now() - 2 * 60_000),
        redeemedById: merchant,
      }),
      coupon('AJENO001', other, { status: 'redeemed', redeemedAt: new Date(), redeemedById: otherMerchant }),
    );

    const res = await request(app)
      .get(`${BASE}/redemptions?limit=1`)
      .set('Authorization', asMerchant);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].code).toBe('MIO000001');
    expect(res.body.data.map((item: { code: string }) => item.code)).not.toContain('AJENO001');
  });

  it('devuelve lista vacía cuando no hay canjes', async () => {
    await createPlace();

    const res = await request(app)
      .get(`${BASE}/redemptions`)
      .set('Authorization', asMerchant);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });
});
