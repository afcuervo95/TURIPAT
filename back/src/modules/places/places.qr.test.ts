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
import { env } from '../../config/env';

const app = createApp();
const PLACE_BASE = '/api/v1/merchant/place';
const QR_BASE = '/api/v1/q';

const merchant = TEST_ACTOR_IDS.merchant;
const otherMerchant = TEST_ACTOR_IDS.otherMerchant;

const asMerchant = bearerFor('merchant', merchant);
const asOther = bearerFor('merchant', otherMerchant);

beforeAll(startTestDatabase, 120_000);
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);
beforeEach(seedTestActors);

const db = () => mongoose.connection.db!;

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

const validBody = (categoryId: string) => ({
  name: 'Taller de cerámica La Ceiba',
  shortDescription: 'Cerámica hecha a mano desde hace tres generaciones',
  address: { line: 'Calle 5 # 4-21', city: 'Popayán' },
  location: { latitude: 2.4419, longitude: -76.6063 },
  categoryIds: [categoryId],
  openingHours: [{ weekday: 1, slots: [{ opensAt: '09:00', closesAt: '18:00' }] }],
  averageVisitMinutes: 40,
});

const createPlace = async (
  auth = asMerchant,
): Promise<{ id: string; token: string }> => {
  const categoryId = await seedCategory();
  const res = await request(app)
    .post(PLACE_BASE)
    .set('Authorization', auth)
    .send(validBody(categoryId));
  expect(res.status).toBe(201);
  return { id: res.body.data.id as string, token: res.body.data.qr.token as string };
};

describe('GET /q/:token', () => {
  it('redirige un local publicado con QR activo a su ficha pública', async () => {
    const { id, token } = await createPlace();

    const res = await request(app).get(`${QR_BASE}/${token}`);

    expect(res.status).toBe(302);
    expect(res.headers.location).toBe(`${env.PLACE_PUBLIC_URL}/${id}`);
  });

  it('no redirige cuando el QR o el local no están vigentes', async () => {
    const scenarios: { label: string; patch: Record<string, unknown> }[] = [
      { label: 'QR inactivo', patch: { 'qr.active': false } },
      { label: 'local en borrador', patch: { status: 'draft' } },
    ];

    for (const scenario of scenarios) {
      await clearTestDatabase();
      await seedTestActors();
      const { token } = await createPlace();
      await db().collection('places').updateOne({}, { $set: scenario.patch });

      const res = await request(app).get(`${QR_BASE}/${token}`);

      expect(res.status, scenario.label).toBe(404);
    }

    const desconocido = await request(app).get(`${QR_BASE}/token-inexistente`);
    expect(desconocido.status).toBe(404);
  });
});

describe('GET /merchant/place/qr', () => {
  it('devuelve un PNG de 2000×2000 del QR del local propio', async () => {
    const { id } = await createPlace();

    const res = await request(app).get(`${PLACE_BASE}/qr`).set('Authorization', asMerchant);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['content-disposition']).toContain(`qr-${id}.png`);

    const png = res.body as Buffer;
    // Firma PNG y dimensiones (IHDR: ancho en bytes 16-19, alto en 20-23, big-endian).
    expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(png.readUInt32BE(16)).toBe(2000);
    expect(png.readUInt32BE(20)).toBe(2000);
  });

  it('responde 404 si el comercio todavía no registró su local', async () => {
    const res = await request(app).get(`${PLACE_BASE}/qr`).set('Authorization', asMerchant);

    expect(res.status).toBe(404);
  });
});

describe('GET /merchant/place/qr/poster', () => {
  it('devuelve un PDF imprimible del cartel del local propio', async () => {
    const { id } = await createPlace();

    const res = await request(app)
      .get(`${PLACE_BASE}/qr/poster`)
      .set('Authorization', asMerchant);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('application/pdf');
    expect(res.headers['content-disposition']).toContain(`cartel-${id}.pdf`);

    const pdf = res.body as Buffer;
    expect(pdf.subarray(0, 4).toString('latin1')).toBe('%PDF');

    // Descargar el cartel deja constancia de que se imprimió (M03 · «Primeros pasos»).
    const stored = await db().collection('places').findOne({});
    expect(stored!.qr.printedAt).toBeInstanceOf(Date);
  });

  it('responde 404 si el comercio todavía no registró su local', async () => {
    const res = await request(app)
      .get(`${PLACE_BASE}/qr/poster`)
      .set('Authorization', asMerchant);

    expect(res.status).toBe(404);
  });
});

describe('POST /merchant/place/qr/regenerate', () => {
  it('emite un token nuevo, sube la versión y deja sin efecto el token anterior', async () => {
    const { token: oldToken } = await createPlace();
    await db().collection('places').updateOne({}, { $set: { 'qr.printedAt': new Date() } });
    const before = await db().collection('places').findOne({});

    const res = await request(app)
      .post(`${PLACE_BASE}/qr/regenerate`)
      .set('Authorization', asMerchant);

    expect(res.status).toBe(200);
    expect(res.body.data.qr.token).toEqual(expect.any(String));
    expect(res.body.data.qr.token).not.toBe(oldToken);
    expect(res.body.data.qr.active).toBe(true);

    const stored = await db().collection('places').findOne({});
    expect(stored!.qr.version).toBe((before!.qr.version ?? 0) + 1);
    expect(stored!.qr.token).toBe(res.body.data.qr.token);
    // El cartel impreso con el token anterior ya no sirve: se borra la marca de «impreso».
    expect(stored!.qr.printedAt).toBeUndefined();

    // El token anterior ya no responde; el nuevo redirige.
    const oldRes = await request(app).get(`${QR_BASE}/${oldToken}`);
    const newRes = await request(app).get(`${QR_BASE}/${res.body.data.qr.token}`);
    expect(oldRes.status).toBe(404);
    expect(newRes.status).toBe(302);
  });

  it('responde 404 si el comercio todavía no registró su local', async () => {
    const res = await request(app)
      .post(`${PLACE_BASE}/qr/regenerate`)
      .set('Authorization', asMerchant);

    expect(res.status).toBe(404);
  });
});

describe('propiedad del QR', () => {
  it('otro comercio recibe 404 al pedir el QR o el cartel ajeno', async () => {
    const { token } = await createPlace();

    const qr = await request(app).get(`${PLACE_BASE}/qr`).set('Authorization', asOther);
    const poster = await request(app)
      .get(`${PLACE_BASE}/qr/poster`)
      .set('Authorization', asOther);

    expect(qr.status).toBe(404);
    expect(poster.status).toBe(404);
    // El QR del dueño sigue respondiendo.
    const own = await request(app).get(`${QR_BASE}/${token}`);
    expect(own.status).toBe(302);
  });
});
