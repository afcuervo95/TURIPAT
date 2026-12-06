import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app';
import { bearerFor, seedTestActors } from '../../common/test/auth-helpers';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../../common/test/test-database';

/** Medios en un temporal, fijado antes de que `config/env.ts` se evalúe (ver places.photos.test). */
const mediaDir = vi.hoisted(() => {
  const base = process.env.TMPDIR ?? process.env.TEMP ?? process.env.TMP ?? '/tmp';
  const dir = `${base}/turipat-media-admin-${process.pid}-${Date.now()}`;
  process.env.MEDIA_DIR = dir;
  return dir;
});

const app = createApp();
const admin = bearerFor('admin');
const merchant = bearerFor('merchant');
const BASE = '/api/v1/admin/heritage-sites';

beforeAll(startTestDatabase, 120_000);
afterAll(async () => {
  await stopTestDatabase();
  rmSync(mediaDir, { recursive: true, force: true });
});
beforeEach(clearTestDatabase);
beforeEach(seedTestActors);

const db = () => mongoose.connection.db!;

/** Mínimo JPEG válido: solo la firma importa para la validación por magic bytes. */
const jpeg = (): Buffer =>
  Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);

const photoPath = (url: string): string => join(mediaDir, 'photos', url.split('/').pop() ?? '');

/** Crea un sitio por la API y lo publica: así ya aparece en `GET /places`. */
const seedSite = async (): Promise<string> => {
  const { insertedId } = await db()
    .collection('categories')
    .insertOne({
      code: `cat-${new mongoose.Types.ObjectId().toHexString().slice(-6)}`,
      name: 'Museos',
      appliesTo: ['heritage'],
      sortOrder: 0,
      active: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  const created = await request(app)
    .post(BASE)
    .set('Authorization', admin)
    .send({
      name: 'Puente del Humilladero',
      shortDescription: 'Puente colonial del siglo XVIII',
      address: { line: 'Calle 2 con Carrera 6', city: 'Popayán' },
      location: { latitude: 2.4419, longitude: -76.6063 },
      categoryIds: [insertedId.toHexString()],
      openingHours: [{ weekday: 1, slots: [{ opensAt: '09:00', closesAt: '17:00' }] }],
      averageVisitMinutes: 45,
    });
  expect(created.status).toBe(201);
  const id = created.body.data.id as string;
  expect(
    (await request(app).post(`${BASE}/${id}/publish`).set('Authorization', admin)).status,
  ).toBe(200);
  return id;
};

describe('DELETE /admin/heritage-sites/:id', () => {
  const remove = (id: string, auth = admin) =>
    request(app).delete(`${BASE}/${id}`).set('Authorization', auth);

  it('responde 204 y el sitio sale de la lista del admin, de la ficha y de los lugares públicos', async () => {
    const id = await seedSite();

    const res = await remove(id);

    expect(res.status).toBe(204);
    const list = await request(app).get(BASE).set('Authorization', admin);
    expect(list.body.data.items).toHaveLength(0);
    expect((await request(app).get(`${BASE}/${id}`).set('Authorization', admin)).status).toBe(404);
    expect((await request(app).get(`/api/v1/places/${id}`)).status).toBe(404);
  });

  it('es un borrado lógico: el documento queda con deletedAt', async () => {
    const id = await seedSite();

    await remove(id);

    const stored = await db()
      .collection('places')
      .findOne({ _id: new mongoose.Types.ObjectId(id) });
    expect(stored?.deletedAt).toBeInstanceOf(Date);
  });

  it('404 si no existe o ya se eliminó; 400 con id inválido; 403 si no es admin', async () => {
    const id = await seedSite();

    expect((await remove(id, merchant)).status).toBe(403);
    expect((await remove(id)).status).toBe(204);
    expect((await remove(id)).status).toBe(404);
    expect((await remove(new mongoose.Types.ObjectId().toHexString())).status).toBe(404);
    expect((await remove('xyz')).status).toBe(400);
  });
});

describe('fotos de un sitio patrimonial (admin)', () => {
  const upload = (id: string, auth = admin) =>
    request(app)
      .post(`${BASE}/${id}/photos`)
      .set('Authorization', auth)
      .attach('photo', jpeg(), { filename: 'foto.jpg', contentType: 'image/jpeg' });

  it('sube la foto a MEDIA_DIR y la URL queda en el sitio', async () => {
    const id = await seedSite();

    const res = await upload(id);

    expect(res.status).toBe(200);
    expect(res.body.data.photos).toHaveLength(1);
    const [photo] = res.body.data.photos as { url: string; sortOrder: number }[];
    expect(photo?.sortOrder).toBe(0);
    expect(photo?.url).toMatch(/\/photos\/[0-9a-f]{24}-[0-9a-f-]+\.jpg$/);
    expect(existsSync(photoPath(photo!.url))).toBe(true);
  });

  it('reordena y borra (el archivo se elimina del disco)', async () => {
    const id = await seedSite();
    await upload(id);
    const second = await upload(id);
    const [first, last] = (second.body.data.photos as { url: string }[]).map((p) => p.url);

    const reordered = await request(app)
      .put(`${BASE}/${id}/photos/order`)
      .set('Authorization', admin)
      .send({ urls: [last, first] });
    const removed = await request(app)
      .delete(`${BASE}/${id}/photos`)
      .set('Authorization', admin)
      .send({ url: first });

    expect(reordered.status).toBe(200);
    expect(reordered.body.data.photos.map((p: { url: string }) => p.url)).toEqual([last, first]);
    expect(removed.status).toBe(200);
    expect(removed.body.data.photos).toEqual([{ url: last, sortOrder: 0 }]);
    expect(existsSync(photoPath(first!))).toBe(false);
  });

  it('rechaza un archivo que no es imagen (400) y más de 8 fotos (409)', async () => {
    const id = await seedSite();
    const notImage = await request(app)
      .post(`${BASE}/${id}/photos`)
      .set('Authorization', admin)
      .attach('photo', Buffer.from('hola'), { filename: 'foto.jpg', contentType: 'image/jpeg' });
    for (let i = 0; i < 8; i += 1) {
      await upload(id);
    }

    expect(notImage.status).toBe(400);
    expect((await upload(id)).status).toBe(409);
  });

  it('404 en un sitio inexistente o eliminado; 403 para un comercio', async () => {
    const id = await seedSite();

    expect((await upload(id, merchant)).status).toBe(403);
    await request(app).delete(`${BASE}/${id}`).set('Authorization', admin);
    expect((await upload(id)).status).toBe(404);
    expect((await upload(new mongoose.Types.ObjectId().toHexString())).status).toBe(404);
  });
});
