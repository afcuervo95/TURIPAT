import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app';
import { createCacheStore, type CacheRedisClient } from '../../common/cache/cache';
import { qrRedirectCacheKey, QR_REDIRECT_TTL_SECONDS } from '../../common/cache/keys';
import { bearerFor, seedTestActors, TEST_ACTOR_IDS } from '../../common/test/auth-helpers';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../../common/test/test-database';
import { env } from '../../config/env';
import { regenerateOwnPlaceQr, resolveQrRedirect } from './places.service';

const app = createApp();
const PLACE_BASE = '/api/v1/merchant/place';

const asMerchant = bearerFor('merchant', TEST_ACTOR_IDS.merchant);

beforeAll(startTestDatabase, 120_000);
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);
beforeEach(seedTestActors);

const db = () => mongoose.connection.db!;

/** Redis en memoria, igual que en `cache.test.ts`, para inyectar el cliente sin Redis real. */
const memoryClient = (isReady = true) => {
  const values = new Map<string, string>();
  const client: CacheRedisClient = {
    isReady,
    get: async (key) => values.get(key) ?? null,
    set: async (key, value) => {
      values.set(key, value);
      return 'OK';
    },
    del: async (key) => (values.delete(key) ? 1 : 0),
  };
  return { client, values };
};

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

const createPlace = async (): Promise<{ id: string; token: string }> => {
  const categoryId = await seedCategory();
  const res = await request(app)
    .post(PLACE_BASE)
    .set('Authorization', asMerchant)
    .send(validBody(categoryId));
  expect(res.status).toBe(201);
  return { id: res.body.data.id as string, token: res.body.data.qr.token as string };
};

describe('caché read-through del QR', () => {
  it('un hit sirve la misma redirección sin consultar Mongo', async () => {
    const { id, token } = await createPlace();
    const { client, values } = memoryClient();
    const cache = createCacheStore(() => client);

    const first = await resolveQrRedirect(token, cache);
    expect(first).toBe(`${env.PLACE_PUBLIC_URL}/${id}`);
    expect(values.get(qrRedirectCacheKey(token))).toBe(JSON.stringify(id));

    // Se borra el local: si el segundo resolve consultara Mongo, devolvería 404.
    await db().collection('places').deleteMany({});
    await expect(resolveQrRedirect(token, cache)).resolves.toBe(`${env.PLACE_PUBLIC_URL}/${id}`);
  });

  it('un fallo de Redis se trata como miss y resuelve por Mongo', async () => {
    const { id, token } = await createPlace();
    const client: CacheRedisClient = {
      isReady: true,
      get: async () => {
        throw new Error('connection lost');
      },
      set: async () => {
        throw new Error('connection lost');
      },
      del: async () => {
        throw new Error('connection lost');
      },
    };
    const cache = createCacheStore(() => client);

    await expect(resolveQrRedirect(token, cache)).resolves.toBe(`${env.PLACE_PUBLIC_URL}/${id}`);
  });

  it('regenerar el QR borra la entrada del token anterior y no cachea el nuevo', async () => {
    const { token: oldToken } = await createPlace();
    const { client, values } = memoryClient();
    const cache = createCacheStore(() => client);

    await resolveQrRedirect(oldToken, cache);
    expect(values.has(qrRedirectCacheKey(oldToken))).toBe(true);

    const regenerated = await regenerateOwnPlaceQr(TEST_ACTOR_IDS.merchant, cache);
    expect(regenerated.qr).not.toBeNull();
    const newToken = regenerated.qr!.token;

    expect(newToken).not.toBe(oldToken);
    expect(values.has(qrRedirectCacheKey(oldToken))).toBe(false);
    // El token nuevo no se cachea acá: solo entra al resolverlo (read-through).
    expect(values.has(qrRedirectCacheKey(newToken))).toBe(false);

    // El token anterior ya no resuelve (no está en Mongo ni en caché).
    await expect(resolveQrRedirect(oldToken, cache)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe('claves y vencimiento de la caché del QR', () => {
  it('fija el formato de la clave y el TTL que promete el diseño', () => {
    expect(qrRedirectCacheKey('abc-123')).toBe('turipat:qr:abc-123');
    expect(QR_REDIRECT_TTL_SECONDS).toBe(300);
  });
});
