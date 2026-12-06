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
const BASE = '/api/v1/merchant/place';

const merchant = TEST_ACTOR_IDS.merchant;
const otherMerchant = TEST_ACTOR_IDS.otherMerchant;

const asMerchant = bearerFor('merchant', merchant);
const asOther = bearerFor('merchant', otherMerchant);
const asTourist = bearerFor('tourist');
const asAdmin = bearerFor('admin');

beforeAll(startTestDatabase, 120_000);
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);
beforeEach(seedTestActors);

const db = () => mongoose.connection.db!;

/** Categoría del catálogo que administra la plataforma (mockups 23/24/36). */
const seedCategory = async (overrides: Record<string, unknown> = {}): Promise<string> => {
  const { insertedId } = await db().collection('categories').insertOne({
    code: `cat-${new mongoose.Types.ObjectId().toHexString().slice(-6)}`,
    name: 'Artesanía',
    appliesTo: ['business'],
    sortOrder: 0,
    active: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });
  return insertedId.toHexString();
};

const validBody = (categoryId: string, extra: Record<string, unknown> = {}) => ({
  name: 'Taller de cerámica La Ceiba',
  shortDescription: 'Cerámica hecha a mano desde hace tres generaciones',
  address: { line: 'Calle 5 # 4-21', city: 'Popayán' },
  location: { latitude: 2.4419, longitude: -76.6063 },
  categoryIds: [categoryId],
  openingHours: [{ weekday: 1, slots: [{ opensAt: '09:00', closesAt: '18:00' }] }],
  averageVisitMinutes: 40,
  ...extra,
});

const create = async (body: Record<string, unknown>, auth = asMerchant) =>
  request(app).post(BASE).set('Authorization', auth).send(body);

/** Cuenta de comercio válida según el `$jsonSchema`, para probar la activación (S1). */
const seedAccount = async (overrides: Record<string, unknown> = {}): Promise<string> => {
  const now = new Date();
  const suffix = new mongoose.Types.ObjectId().toHexString().slice(-6);
  const { insertedId } = await db().collection('accounts').insertOne({
    email: `comercio-${suffix}@turipat.co`,
    name: 'Comercio de prueba',
    role: 'merchant',
    status: 'pendingVerification',
    emailVerified: false,
    passwordHash: null,
    providers: [{ type: 'local', linkedAt: now }],
    merchantProfile: {
      nit: { number: `900${suffix.replace(/[a-f]/g, '1')}`, checkDigit: 1, verifiedByMod11: true, verifiedAt: now },
      legalName: 'Comercio de prueba',
      phone: '+57 300 123 4567',
      contactEmail: `contacto-${suffix}@turipat.co`,
    },
    lastLoginAt: null,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });
  return insertedId.toHexString();
};

describe('POST /merchant/place', () => {
  it('crea el local del comercio autenticado en borrador y con su QR', async () => {
    const categoryId = await seedCategory();

    const res = await create(validBody(categoryId));

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      type: 'business',
      name: 'Taller de cerámica La Ceiba',
      status: 'published',
      averageVisitMinutes: 40,
      qr: { active: true },
    });
    expect(res.body.data.qr.token).toEqual(expect.any(String));
    expect(res.body.data).not.toHaveProperty('ownerId');

    const stored = await db().collection('places').findOne({});
    expect(stored!.ownerId!.toHexString()).toBe(merchant.toHexString());
    expect(stored!.createdById.toHexString()).toBe(merchant.toHexString());
    expect(stored!.status).toBe('published');
    expect(stored!.publishedAt).toBeInstanceOf(Date);
    expect(stored!.metrics).toMatchObject({ totalRatings: 0, totalCheckins: 0 });
  });

  it('publica el local al darlo de alta y deja la cuenta activa (S1)', async () => {
    const accountId = await seedAccount();
    const auth = bearerFor('merchant', new mongoose.Types.ObjectId(accountId));
    const categoryId = await seedCategory();

    const res = await create(validBody(categoryId), auth);

    expect(res.status).toBe(201);
    const cuenta = await db().collection('accounts').findOne({ _id: new mongoose.Types.ObjectId(accountId) });
    expect(cuenta!.status).toBe('active');
  });

  it('no reactiva una cuenta suspendida al publicar', async () => {
    const accountId = await seedAccount({ status: 'suspended' });
    const auth = bearerFor('merchant', new mongoose.Types.ObjectId(accountId));
    const categoryId = await seedCategory();

    await create(validBody(categoryId), auth);

    const cuenta = await db().collection('accounts').findOne({ _id: new mongoose.Types.ObjectId(accountId) });
    expect(cuenta!.status).toBe('suspended');
  });

  it('avisa que el comercio ya tiene local en vez de crear otro', async () => {
    const categoryId = await seedCategory();
    await create(validBody(categoryId));

    const res = await create(validBody(categoryId, { name: 'Otro local' }));

    expect(res.status).toBe(409);
    await expect(db().collection('places').countDocuments()).resolves.toBe(1);
  });

  it('rechaza una categoría inactiva o que no aplica a negocios', async () => {
    const inactiva = await seedCategory({ active: false });
    const patrimonial = await seedCategory({ appliesTo: ['heritage'] });

    const porInactiva = await create(validBody(inactiva));
    const porTipo = await create(validBody(patrimonial));

    expect(porInactiva.status).toBe(400);
    expect(porTipo.status).toBe(400);
    await expect(db().collection('places').countDocuments()).resolves.toBe(0);
  });

  it('exige sesión de comercio', async () => {
    const categoryId = await seedCategory();
    const body = validBody(categoryId);

    const sinSesion = await request(app).post(BASE).send(body);
    const comoTurista = await create(body, asTourist);
    const comoAdmin = await create(body, asAdmin);

    expect(sinSesion.status).toBe(401);
    expect(comoTurista.status).toBe(403);
    expect(comoAdmin.status).toBe(403);
  });
});

describe('GET /merchant/place', () => {
  it('devuelve el local propio y no el de otro comercio', async () => {
    const categoryId = await seedCategory();
    await create(validBody(categoryId));

    const propio = await request(app).get(BASE).set('Authorization', asMerchant);
    const ajeno = await request(app).get(BASE).set('Authorization', asOther);

    expect(propio.status).toBe(200);
    expect(propio.body.data.name).toBe('Taller de cerámica La Ceiba');
    expect(ajeno.status).toBe(404);
  });

  it('incluye el «ID del local» de M05, estable y con el prefijo de su categoría', async () => {
    const categoryId = await seedCategory({ name: 'Cerámica' });
    await create(validBody(categoryId));

    const primera = await request(app).get(BASE).set('Authorization', asMerchant);
    const segunda = await request(app).get(BASE).set('Authorization', asMerchant);

    expect(primera.body.data.shortCode).toMatch(/^CER-\d{4}$/);
    expect(segunda.body.data.shortCode).toBe(primera.body.data.shortCode);
  });

  it('responde 404 mientras el comercio no haya registrado su local', async () => {
    const res = await request(app).get(BASE).set('Authorization', asMerchant);

    expect(res.status).toBe(404);
    expect(res.body.error.message).toMatch(/local/i);
  });
});

describe('PATCH /merchant/place', () => {
  const patch = async (body: Record<string, unknown>, auth = asMerchant) =>
    request(app).patch(BASE).set('Authorization', auth).send(body);

  it('edita los campos de la pantalla "Mi negocio"', async () => {
    const categoryId = await seedCategory();
    await create(validBody(categoryId));

    const res = await patch({
      name: 'Taller La Ceiba y taller de barro',
      culturalDescription: 'Tres generaciones moldeando arcilla de la región.',
      averageVisitMinutes: 55,
      location: { latitude: 2.4425, longitude: -76.6068 },
      openingHours: [{ weekday: 2, slots: [{ opensAt: '10:00', closesAt: '17:00' }] }],
    });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      name: 'Taller La Ceiba y taller de barro',
      averageVisitMinutes: 55,
    });

    const stored = await db().collection('places').findOne({});
    expect(stored!.name).toBe('Taller La Ceiba y taller de barro');
    expect(stored!.averageVisitMinutes).toBe(55);
    expect(stored!.culturalDescription).toBe('Tres generaciones moldeando arcilla de la región.');
    expect(stored!.location.coordinates).toEqual([-76.6068, 2.4425]);
    expect(stored!.openingHours[0].weekday).toBe(2);
  });

  it('rechaza una historia de más de 600 caracteres', async () => {
    const categoryId = await seedCategory();
    await create(validBody(categoryId));

    const res = await patch({ culturalDescription: 'a'.repeat(601) });

    expect(res.status).toBe(400);
  });

  it('rechaza una categoría inactiva', async () => {
    const activa = await seedCategory();
    await create(validBody(activa));
    const inactiva = await seedCategory({ active: false });

    const res = await patch({ categoryIds: [inactiva] });

    expect(res.status).toBe(400);
    const stored = await db().collection('places').findOne({});
    expect(stored!.categories[0].toHexString()).toBe(activa);
  });

  it('no edita el local de otro comercio y responde 404', async () => {
    const categoryId = await seedCategory();
    await create(validBody(categoryId));

    const res = await patch({ name: 'Secuestrado' }, asOther);

    expect(res.status).toBe(404);
    const stored = await db().collection('places').findOne({});
    expect(stored!.name).toBe('Taller de cerámica La Ceiba');
  });

  it('no permite cambiar el estado desde la edición', async () => {
    const categoryId = await seedCategory();
    await create(validBody(categoryId));

    const res = await patch({ status: 'published' });

    expect(res.status).toBe(400);
  });

  it('exige al menos un campo', async () => {
    const categoryId = await seedCategory();
    await create(validBody(categoryId));

    const res = await patch({});

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    // Un cuerpo vacío no puede tocar el documento.
    const stored = await db().collection('places').findOne({});
    expect(stored!.name).toBe('Taller de cerámica La Ceiba');
  });
});
