import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app';
import { bearerFor, seedTestActors, TEST_ACTOR_IDS } from '../../common/test/auth-helpers';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../../common/test/test-database';

/**
 * El directorio de medios vive en un temporal del sistema y se fija **antes** de que
 * `config/env.ts` se evalúe (vi.hoisted corre antes de los imports), para que las fotos
 * de prueba nunca toquen el `media/` del repositorio.
 */
const mediaDir = vi.hoisted(() => {
  const base = process.env.TMPDIR ?? process.env.TEMP ?? process.env.TMP ?? '/tmp';
  const dir = `${base}/turipat-media-${process.pid}-${Date.now()}`;
  process.env.MEDIA_DIR = dir;
  return dir;
});

const app = createApp();
const BASE = '/api/v1/merchant/place';

const merchant = TEST_ACTOR_IDS.merchant;
const otherMerchant = TEST_ACTOR_IDS.otherMerchant;

const asMerchant = bearerFor('merchant', merchant);
const asOther = bearerFor('merchant', otherMerchant);

beforeAll(startTestDatabase, 120_000);
afterAll(async () => {
  await stopTestDatabase();
  rmSync(mediaDir, { recursive: true, force: true });
});
beforeEach(clearTestDatabase);
beforeEach(seedTestActors);

const db = () => mongoose.connection.db!;

/** Ruta en disco de una foto a partir de su URL (`${MEDIA_BASE_URL}/photos/<archivo>`). */
const photoPath = (url: string): string => {
  const parts = url.split('/');
  const filename = parts[parts.length - 1];
  if (!filename) {
    throw new Error(`URL de foto sin nombre de archivo: ${url}`);
  }
  return join(mediaDir, 'photos', filename);
};

/** Mínimo JPEG válido: solo la firma es relevante para la validación por magic bytes. */
const jpeg = (): Buffer => Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);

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

const createPlace = async (auth = asMerchant): Promise<void> => {
  const categoryId = await seedCategory();
  const res = await request(app).post(BASE).set('Authorization', auth).send(validBody(categoryId));
  expect(res.status).toBe(201);
};

const upload = (auth: string, content: Buffer, filename: string) =>
  request(app).post(`${BASE}/photos`).set('Authorization', auth).attach('photo', content, filename);

const uploadJpeg = async (auth = asMerchant): Promise<string> => {
  const res = await upload(auth, jpeg(), 'foto.jpg');
  expect(res.status).toBe(200);
  const photos = res.body.data.photos as Array<{ url: string; sortOrder: number }>;
  return photos[photos.length - 1]!.url;
};

describe('POST /merchant/place/photos', () => {
  it('sube una foto y la añade con sortOrder 0 y una URL http guardada en disco', async () => {
    await createPlace();

    const res = await upload(asMerchant, jpeg(), 'foto.jpg');

    expect(res.status).toBe(200);
    expect(res.body.data.photos).toHaveLength(1);
    expect(res.body.data.photos[0].sortOrder).toBe(0);
    expect(res.body.data.photos[0].url).toMatch(/^https?:\/\//);
    expect(existsSync(photoPath(res.body.data.photos[0].url))).toBe(true);
  });

  it('rechaza un archivo de texto renombrado a .jpg por sus magic bytes', async () => {
    await createPlace();

    const res = await upload(asMerchant, Buffer.from('esto no es una imagen'), 'fake.jpg');

    expect(res.status).toBe(400);
    const stored = await db().collection('places').findOne({});
    expect(stored!.photos ?? []).toHaveLength(0);
  });

  it('rechaza una foto de más de 5 MB', async () => {
    await createPlace();

    const grande = Buffer.concat([jpeg(), Buffer.alloc(5 * 1024 * 1024)]);
    const res = await upload(asMerchant, grande, 'grande.jpg');

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/5 MB/);
    const stored = await db().collection('places').findOne({});
    expect(stored!.photos ?? []).toHaveLength(0);
  });

  it('rechaza la novena foto (máximo 8)', async () => {
    await createPlace();

    for (let i = 0; i < 8; i += 1) {
      const res = await upload(asMerchant, jpeg(), `foto-${i}.jpg`);
      expect(res.status).toBe(200);
    }

    const novena = await upload(asMerchant, jpeg(), 'foto-9.jpg');

    expect(novena.status).toBe(409);
    const stored = await db().collection('places').findOne({});
    expect(stored!.photos).toHaveLength(8);
  });

  it('responde 404 si el comercio todavía no registró su local', async () => {
    const res = await upload(asMerchant, jpeg(), 'foto.jpg');

    expect(res.status).toBe(404);
  });

  it('responde 400 si no llega el campo photo', async () => {
    await createPlace();

    const res = await request(app).post(`${BASE}/photos`).set('Authorization', asMerchant);

    expect(res.status).toBe(400);
  });
});

describe('DELETE /merchant/place/photos', () => {
  it('borra la entrada y el archivo y renumera sortOrder 0..n-1', async () => {
    await createPlace();
    const primera = await uploadJpeg();
    const segunda = await uploadJpeg();
    const tercera = await uploadJpeg();

    expect(existsSync(photoPath(segunda))).toBe(true);

    const res = await request(app)
      .delete(`${BASE}/photos`)
      .set('Authorization', asMerchant)
      .send({ url: segunda });

    expect(res.status).toBe(200);
    expect(res.body.data.photos).toHaveLength(2);
    expect(res.body.data.photos.map((p: { url: string }) => p.url)).toEqual([primera, tercera]);
    expect(res.body.data.photos.map((p: { sortOrder: number }) => p.sortOrder)).toEqual([0, 1]);
    expect(existsSync(photoPath(segunda))).toBe(false);
    expect(existsSync(photoPath(primera))).toBe(true);
    expect(existsSync(photoPath(tercera))).toBe(true);
  });

  it('responde 404 con una URL que no está entre las fotos', async () => {
    await createPlace();
    await uploadJpeg();

    const res = await request(app)
      .delete(`${BASE}/photos`)
      .set('Authorization', asMerchant)
      .send({ url: 'http://localhost:3000/api/v1/media/photos/no-existe.jpg' });

    expect(res.status).toBe(404);
  });
});

describe('PUT /merchant/place/photos/order', () => {
  it('persiste el nuevo orden de las fotos', async () => {
    await createPlace();
    const primera = await uploadJpeg();
    const segunda = await uploadJpeg();
    const tercera = await uploadJpeg();

    const res = await request(app)
      .put(`${BASE}/photos/order`)
      .set('Authorization', asMerchant)
      .send({ urls: [tercera, primera, segunda] });

    expect(res.status).toBe(200);
    expect(res.body.data.photos.map((p: { url: string }) => p.url)).toEqual([
      tercera,
      primera,
      segunda,
    ]);
    expect(res.body.data.photos.map((p: { sortOrder: number }) => p.sortOrder)).toEqual([0, 1, 2]);

    const stored = await db().collection('places').findOne({});
    expect(stored!.photos.map((p: { url: string }) => p.url)).toEqual([
      tercera,
      primera,
      segunda,
    ]);
  });

  it('rechaza un conjunto de URLs que no coincide con las fotos actuales', async () => {
    await createPlace();
    const primera = await uploadJpeg();
    await uploadJpeg();

    const porSubconjunto = await request(app)
      .put(`${BASE}/photos/order`)
      .set('Authorization', asMerchant)
      .send({ urls: [primera] });
    const porDuplicado = await request(app)
      .put(`${BASE}/photos/order`)
      .set('Authorization', asMerchant)
      .send({ urls: [primera, primera] });

    expect(porSubconjunto.status).toBe(400);
    expect(porDuplicado.status).toBe(400);

    const stored = await db().collection('places').findOne({});
    expect(stored!.photos).toHaveLength(2);
    expect(stored!.photos.map((p: { sortOrder: number }) => p.sortOrder)).toEqual([0, 1]);
  });
});

describe('propiedad del local en fotos', () => {
  it('otro comercio recibe 404 al subir y al borrar una foto ajena', async () => {
    await createPlace();
    const url = await uploadJpeg();

    const subida = await upload(asOther, jpeg(), 'ajena.jpg');
    const borrado = await request(app)
      .delete(`${BASE}/photos`)
      .set('Authorization', asOther)
      .send({ url });

    expect(subida.status).toBe(404);
    expect(borrado.status).toBe(404);
    // La foto del dueño sigue intacta.
    expect(existsSync(photoPath(url))).toBe(true);
  });
});
