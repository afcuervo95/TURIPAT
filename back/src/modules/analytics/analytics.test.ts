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
import { getTodayInBogota } from '../itineraries/engine/business-date';
import { addDays } from './analytics.service';

const app = createApp();
const PLACE_BASE = '/api/v1/merchant/place';
const URL = '/api/v1/merchant/dashboard';

const merchant = TEST_ACTOR_IDS.merchant;
const asMerchant = bearerFor('merchant', merchant);
const asOther = bearerFor('merchant', TEST_ACTOR_IDS.otherMerchant);
const asTourist = bearerFor('tourist');

beforeAll(startTestDatabase, 120_000);
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);
beforeEach(seedTestActors);

const db = () => mongoose.connection.db!;
const DAY = 24 * 60 * 60 * 1000;
const today = () => getTodayInBogota();

const seedCategory = async (): Promise<string> => {
  const { insertedId } = await db()
    .collection('categories')
    .insertOne({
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
const createPlace = async (
  auth = asMerchant,
  extra: Record<string, unknown> = {},
): Promise<mongoose.Types.ObjectId> => {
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
      ...extra,
    });
  expect(res.status).toBe(201);
  return new mongoose.Types.ObjectId(res.body.data.id as string);
};

const checkin = (
  placeId: mongoose.Types.ObjectId,
  day: string,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> => ({
  placeId,
  author: { type: 'anonymous', anonymousId: new mongoose.Types.ObjectId().toHexString() },
  occurredAt: new Date(`${day}T15:00:00-05:00`),
  day,
  location: { type: 'Point', coordinates: [-75.6961, 4.8133] },
  distanceM: 10,
  qrToken: 'token',
  result: 'success',
  createdAt: new Date(),
  ...overrides,
});

const addCheckins = async (
  placeId: mongoose.Types.ObjectId,
  day: string,
  count: number,
  overrides: Record<string, unknown> = {},
) => {
  if (count === 0) return;
  await db()
    .collection('checkins')
    .insertMany(Array.from({ length: count }, () => checkin(placeId, day, overrides)));
};

const promotion = (
  placeId: mongoose.Types.ObjectId,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> => ({
  _id: new mongoose.Types.ObjectId(),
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

const redeemedCoupon = (
  placeId: mongoose.Types.ObjectId,
  redeemedAt: Date,
  code: string,
): Record<string, unknown> => ({
  code,
  promotionId: new mongoose.Types.ObjectId(),
  placeId,
  ownerId: new mongoose.Types.ObjectId(),
  status: 'redeemed',
  issuedAt: new Date(redeemedAt.getTime() - 60_000),
  issueDay: today(),
  expiresAt: new Date(redeemedAt.getTime() + DAY),
  redeemedAt,
  redeemedById: merchant,
  redemptionChannel: 'manual',
  itineraryId: null,
  createdAt: new Date(redeemedAt.getTime() - 60_000),
});

const get = (auth?: string) => {
  const req = request(app).get(URL);
  return auth ? req.set('Authorization', auth) : req;
};

describe('GET /api/v1/merchant/dashboard (M03 · mockups 21, 22 y móvil)', () => {
  it('responde 401 sin sesión y 403 si la cuenta no es de comercio', async () => {
    expect((await get()).status).toBe(401);
    expect((await get(asTourist)).status).toBe(403);
  });

  it('sin local registrado devuelve ceros, siete días vacíos y solo la cuenta como paso hecho', async () => {
    const res = await get(asMerchant);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const data = res.body.data;
    expect(data.business).toEqual({ name: 'Comercio de prueba', placeId: null });
    expect(data.summary).toEqual({
      visits: 0,
      couponsRedeemed: 0,
      redemptionRate: 0,
      activePromotions: 0,
      promotionsAtLimitToday: 0,
      ratingAverage: 0,
      ratingCount: 0,
    });
    expect(data.visitsByDay).toHaveLength(7);
    expect(data.visitsByDay.every((day: { visits: number }) => day.visits === 0)).toBe(true);
    expect(data.onboarding.completed).toBe(1);
    expect(data.onboarding.steps.map((s: { id: string; done: boolean }) => [s.id, s.done])).toEqual(
      [
        ['account', true],
        ['profile', false],
        ['story', false],
        ['qr', false],
        ['promotion', false],
      ],
    );
  });

  it('cuenta las visitas de los últimos 7 días, rellena con 0 y deja la más antigua primero', async () => {
    const placeId = await createPlace();
    const t = today();
    await addCheckins(placeId, t, 4);
    await addCheckins(placeId, addDays(t, -2), 3);
    await addCheckins(placeId, addDays(t, -6), 2);
    // Fuera de la ventana, de otro resultado o de otro local: no cuentan.
    await addCheckins(placeId, addDays(t, -7), 9);
    await addCheckins(placeId, t, 5, { result: 'out_of_radius' });
    const otherPlace = await createPlace(asOther);
    await addCheckins(otherPlace, t, 7);

    const { data } = (await get(asMerchant)).body;

    expect(data.business.placeId).toBe(placeId.toHexString());
    expect(data.today).toBe(t);
    expect(data.visitsByDay.map((d: { date: string }) => d.date)).toEqual(
      Array.from({ length: 7 }, (_, i) => addDays(t, i - 6)),
    );
    expect(data.visitsByDay.map((d: { visits: number }) => d.visits)).toEqual([
      2, 0, 0, 0, 3, 0, 4,
    ]);
    expect(data.summary.visits).toBe(9);
    for (const day of data.visitsByDay as { weekday: number }[]) {
      expect(day.weekday).toBeGreaterThanOrEqual(1);
      expect(day.weekday).toBeLessThanOrEqual(7);
    }
  });

  it('calcula los cupones redimidos de la ventana y su porcentaje sobre las visitas', async () => {
    const placeId = await createPlace();
    await addCheckins(placeId, today(), 10);
    await db()
      .collection('coupons')
      .insertMany([
        redeemedCoupon(placeId, new Date(Date.now() - 60_000), 'AAAAAA11'),
        redeemedCoupon(placeId, new Date(Date.now() - 2 * DAY), 'AAAAAA22'),
        redeemedCoupon(placeId, new Date(Date.now() - 20 * DAY), 'AAAAAA33'),
      ]);

    const { data } = (await get(asMerchant)).body;

    expect(data.summary.couponsRedeemed).toBe(2);
    expect(data.summary.redemptionRate).toBe(20);
  });

  it('cuenta solo las promociones activas y vigentes, y detecta las que llegan al límite de hoy', async () => {
    const placeId = await createPlace();
    const atLimit = promotion(placeId, { limit: { perDay: 2, total: null } });
    const free = promotion(placeId, { limit: { perDay: 50, total: null } });
    await db()
      .collection('promotions')
      .insertMany([
        atLimit,
        free,
        promotion(placeId, { status: 'paused' }),
        promotion(placeId, { status: 'draft' }),
        promotion(placeId, {
          validity: { from: new Date(Date.now() - 5 * DAY), to: new Date(Date.now() - DAY) },
        }),
        promotion(placeId, {
          validity: { from: new Date(Date.now() + DAY), to: new Date(Date.now() + 5 * DAY) },
        }),
      ]);
    await db()
      .collection('promotionCounters')
      .insertMany([
        { promotionId: atLimit._id, date: today(), issued: 2, redeemed: 0 },
        { promotionId: free._id, date: today(), issued: 3, redeemed: 0 },
      ]);

    const { data } = (await get(asMerchant)).body;

    expect(data.summary.activePromotions).toBe(2);
    expect(data.summary.promotionsAtLimitToday).toBe(1);
  });

  it('un límite diario de ayer no cuenta hoy, pero el total agotado sí', async () => {
    const placeId = await createPlace();
    const dailyYesterday = promotion(placeId, { limit: { perDay: 2, total: null } });
    const totalReached = promotion(placeId, { limit: { perDay: null, total: 5 } });
    await db().collection('promotions').insertMany([dailyYesterday, totalReached]);
    await db()
      .collection('promotionCounters')
      .insertMany([
        { promotionId: dailyYesterday._id, date: addDays(today(), -1), issued: 2, redeemed: 0 },
        { promotionId: totalReached._id, date: addDays(today(), -3), issued: 3, redeemed: 0 },
        { promotionId: totalReached._id, date: addDays(today(), -1), issued: 2, redeemed: 0 },
      ]);

    const { data } = (await get(asMerchant)).body;

    expect(data.summary.activePromotions).toBe(2);
    expect(data.summary.promotionsAtLimitToday).toBe(1);
  });

  it('toma la calificación de las métricas del local', async () => {
    const placeId = await createPlace();
    await db()
      .collection('places')
      .updateOne(
        { _id: placeId },
        { $set: { 'metrics.averageRating': 4.7, 'metrics.totalRatings': 38 } },
      );

    const { data } = (await get(asMerchant)).body;

    expect(data.summary.ratingAverage).toBe(4.7);
    expect(data.summary.ratingCount).toBe(38);
  });

  it('marca «Primeros pasos» según el local, la historia, el cartel impreso y las promociones', async () => {
    const placeId = await createPlace();
    const steps = async () =>
      (await get(asMerchant)).body.data.onboarding as {
        completed: number;
        steps: { id: string; done: boolean }[];
      };
    const done = (onboarding: { steps: { id: string; done: boolean }[] }) =>
      onboarding.steps.filter((step) => step.done).map((step) => step.id);

    expect(done(await steps())).toEqual(['account', 'profile']);

    await db()
      .collection('places')
      .updateOne(
        { _id: placeId },
        { $set: { culturalDescription: 'Tres generaciones de alfareros' } },
      );
    expect(done(await steps())).toEqual(['account', 'profile', 'story']);

    // Una promoción en borrador no cuenta como publicada.
    await db()
      .collection('promotions')
      .insertOne(promotion(placeId, { status: 'draft' }));
    expect(done(await steps())).toEqual(['account', 'profile', 'story']);

    await db().collection('promotions').insertOne(promotion(placeId));
    const poster = await request(app)
      .get(`${PLACE_BASE}/qr/poster`)
      .set('Authorization', asMerchant);
    expect(poster.status).toBe(200);

    const all = await steps();
    expect(done(all)).toEqual(['account', 'profile', 'story', 'qr', 'promotion']);
    expect(all.completed).toBe(5);
  });

  it('regenerar el QR desmarca «Imprimir tu código QR»', async () => {
    await createPlace();
    await request(app).get(`${PLACE_BASE}/qr/poster`).set('Authorization', asMerchant);
    const printed = (await get(asMerchant)).body.data.onboarding.steps.find(
      (s: { id: string }) => s.id === 'qr',
    );
    expect(printed.done).toBe(true);

    await request(app).post(`${PLACE_BASE}/qr/regenerate`).set('Authorization', asMerchant);

    const after = (await get(asMerchant)).body.data.onboarding.steps.find(
      (s: { id: string }) => s.id === 'qr',
    );
    expect(after.done).toBe(false);
  });

  it('cada comercio ve solo lo suyo', async () => {
    const mine = await createPlace();
    const theirs = await createPlace(asOther, { name: 'Otro local' });
    await addCheckins(mine, today(), 3);
    await addCheckins(theirs, today(), 8);

    const { data } = (await get(asMerchant)).body;
    const other = (await get(asOther)).body.data;

    expect(data.summary.visits).toBe(3);
    expect(other.summary.visits).toBe(8);
    expect(other.business.name).toBe('Otro local');
  });

  it('no expone datos de turistas', async () => {
    const placeId = await createPlace();
    await addCheckins(placeId, today(), 2);

    const res = await get(asMerchant);

    expect(JSON.stringify(res.body)).not.toMatch(/anonymousId|accountId|authorId|author/);
  });
});

describe('addDays', () => {
  it('suma y resta días de calendario cruzando mes y año', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2026-10-20', 0)).toBe('2026-10-20');
  });
});
