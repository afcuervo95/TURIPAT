import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app';
import { closeTestDb, connectTestDb, resetTestDb } from '../../common/db/test-db';

const app = createApp();
const PLACE_ID = new mongoose.Types.ObjectId('656000000000000000000001');
const OTHER_PLACE_ID = '656000000000000000000099';
const OWNER_ID = new mongoose.Types.ObjectId('6712a3f4c1d2e3b4a5f60718');
const FIXTURE_NOW = Date.now();
const DAY = 24 * 60 * 60 * 1000;

const expiresSoon = new Date(FIXTURE_NOW + 5 * DAY);
const expiresLater = new Date(FIXTURE_NOW + 10 * DAY);
const expiresLast = new Date(FIXTURE_NOW + 15 * DAY);

const promotion = (
  id: string,
  overrides: Record<string, unknown> = {},
): Record<string, unknown> => ({
  _id: new mongoose.Types.ObjectId(id),
  placeId: PLACE_ID,
  ownerId: OWNER_ID,
  title: 'Promoción de prueba',
  description: 'Descripción de prueba',
  discountType: 'percentage',
  value: 10,
  currency: 'COP',
  validity: { from: new Date(FIXTURE_NOW - DAY), to: expiresSoon },
  limit: { perDay: 10, total: 100 },
  status: 'active',
  createdAt: new Date(FIXTURE_NOW - DAY),
  updatedAt: new Date(FIXTURE_NOW - DAY),
  ...overrides,
});

const fixtures = [
  promotion('657000000000000000000001', {
    title: '10% en artesanías',
    value: 10,
  }),
  promotion('657000000000000000000002', {
    title: 'Clase de torno gratis',
    discountType: 'product',
    value: null,
    validity: { from: new Date(FIXTURE_NOW - DAY), to: expiresLater },
    limit: { perDay: null, total: null },
  }),
  promotion('657000000000000000000003', {
    title: 'Beneficio especial',
    discountType: 'other',
    value: null,
    validity: { from: new Date(FIXTURE_NOW - DAY), to: expiresLast },
    limit: { perDay: 5, total: null },
  }),
  promotion('657000000000000000000004', {
    title: 'Promoción pausada',
    status: 'paused',
  }),
  promotion('657000000000000000000005', {
    title: 'Promoción vencida',
    validity: { from: new Date(FIXTURE_NOW - 2 * DAY), to: new Date(FIXTURE_NOW - DAY) },
  }),
  promotion('657000000000000000000006', {
    title: 'Promoción futura',
    validity: { from: new Date(FIXTURE_NOW + DAY), to: new Date(FIXTURE_NOW + 2 * DAY) },
  }),
  promotion('657000000000000000000007', {
    title: 'Promoción en borrador',
    status: 'draft',
  }),
  promotion('657000000000000000000008', {
    title: 'Promoción finalizada',
    status: 'finished',
  }),
];

beforeAll(async () => {
  await connectTestDb();
});

afterAll(async () => {
  await closeTestDb();
});

beforeEach(async () => {
  await resetTestDb({ promotions: fixtures });
});

describe('GET /api/v1/promotions (T07)', () => {
  it('devuelve promociones activas y vigentes ordenadas por vencimiento, sin datos internos', async () => {
    const res = await request(app).get(`/api/v1/promotions?placeId=${PLACE_ID.toHexString()}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual([
      {
        _id: '657000000000000000000001',
        title: '10% en artesanías',
        discountType: 'percentage',
        value: 10,
        expiresAt: expiresSoon.toISOString(),
        limit: { perDay: 10, total: 100 },
      },
      {
        _id: '657000000000000000000002',
        title: 'Clase de torno gratis',
        discountType: 'product',
        value: null,
        expiresAt: expiresLater.toISOString(),
        limit: { perDay: null, total: null },
      },
      {
        _id: '657000000000000000000003',
        title: 'Beneficio especial',
        discountType: 'other',
        value: null,
        expiresAt: expiresLast.toISOString(),
        limit: { perDay: 5, total: null },
      },
    ]);
  });

  it('devuelve 200 con data vacía si el lugar no tiene promociones o no existe', async () => {
    const noPromotions = await request(app).get(
      '/api/v1/promotions?placeId=656000000000000000000002',
    );
    const unknownPlace = await request(app).get(`/api/v1/promotions?placeId=${OTHER_PLACE_ID}`);

    expect(noPromotions.status).toBe(200);
    expect(noPromotions.body).toEqual({ success: true, data: [] });
    expect(unknownPlace.status).toBe(200);
    expect(unknownPlace.body).toEqual({ success: true, data: [] });
  });

  it('responde 400 si placeId falta o no es un ObjectId válido', async () => {
    const missing = await request(app).get('/api/v1/promotions');
    const invalid = await request(app).get('/api/v1/promotions?placeId=no-es-un-id');

    expect(missing.status).toBe(400);
    expect(missing.body).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } });
    expect(invalid.status).toBe(400);
    expect(invalid.body).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } });
  });
});
