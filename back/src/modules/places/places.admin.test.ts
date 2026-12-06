import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app';
import { bearerFor, seedTestActors } from '../../common/test/auth-helpers';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../../common/test/test-database';

const app = createApp();
const admin = bearerFor('admin');
const tourist = bearerFor('tourist');
const BASE = '/api/v1/admin/heritage-sites';

beforeAll(startTestDatabase, 120_000);
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);
beforeEach(seedTestActors);

const seedCategory = async (overrides: Record<string, unknown> = {}) => {
  const { insertedId } = await mongoose.connection.db!.collection('categories').insertOne({
    code: `cat-${new mongoose.Types.ObjectId().toHexString().slice(-6)}`,
    name: 'Museos',
    appliesTo: ['heritage'],
    sortOrder: 0,
    active: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });
  return insertedId.toHexString();
};

const validBody = (categoryId: string, extra: Record<string, unknown> = {}) => ({
  name: 'Puente del Humilladero',
  shortDescription: 'Puente colonial del siglo XVIII',
  address: { line: 'Calle 2 con Carrera 6', city: 'Popayán' },
  location: { latitude: 2.4419, longitude: -76.6063 },
  categoryIds: [categoryId],
  openingHours: [{ weekday: 1, slots: [{ opensAt: '09:00', closesAt: '17:00' }] }],
  averageVisitMinutes: 45,
  ...extra,
});

const create = (body: Record<string, unknown>, auth = admin) =>
  request(app).post(BASE).set('Authorization', auth).send(body);

describe('POST /admin/heritage-sites', () => {
  it('crea un sitio en borrador cumpliendo el $jsonSchema (sin dueño ni QR)', async () => {
    const categoryId = await seedCategory();

    const res = await create(validBody(categoryId));

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      type: 'heritage',
      status: 'draft',
      publishedAt: null,
      location: { latitude: 2.4419, longitude: -76.6063 },
      categoryIds: [categoryId],
    });
    const stored = await mongoose.connection.db!.collection('places').findOne({});
    expect(stored).toMatchObject({
      ownerId: null,
      qr: null,
      location: { type: 'Point', coordinates: [-76.6063, 2.4419] },
      metrics: { totalCheckins: 0 },
    });
  });

  it('con status published fija publishedAt', async () => {
    const categoryId = await seedCategory();

    const res = await create(validBody(categoryId, { status: 'published' }));

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('published');
    expect(res.body.data.publishedAt).toEqual(expect.any(String));
  });

  it('exige sesión de administrador (401 / 403)', async () => {
    const categoryId = await seedCategory();

    const sinSesion = await request(app).post(BASE).send(validBody(categoryId));
    const turista = await create(validBody(categoryId), tourist);

    expect(sinSesion.status).toBe(401);
    expect(turista.status).toBe(403);
  });

  it('rechaza categorías inexistentes, inactivas o que no aplican a heritage', async () => {
    const inactiva = await seedCategory({ active: false });
    const soloNegocio = await seedCategory({ appliesTo: ['business'] });
    const inexistente = new mongoose.Types.ObjectId().toHexString();

    for (const id of [inactiva, soloNegocio, inexistente]) {
      const res = await create(validBody(id));
      expect(res.status).toBe(400);
      expect(res.body.error.details.categoryIds).toEqual([id]);
    }
    expect(await mongoose.connection.db!.collection('places').countDocuments()).toBe(0);
  });

  it('valida el body: tramo con cierre antes de apertura, coordenadas y campos extra', async () => {
    const categoryId = await seedCategory();

    const tramo = await create(
      validBody(categoryId, {
        openingHours: [{ weekday: 1, slots: [{ opensAt: '18:00', closesAt: '09:00' }] }],
      }),
    );
    const latitud = await create(validBody(categoryId, { location: { latitude: 95, longitude: 0 } }));
    const extra = await create(validBody(categoryId, { ownerId: '665f1c2e9b1d8a0012a4c3d1' }));

    expect(tramo.status).toBe(400);
    expect(latitud.status).toBe(400);
    expect(extra.status).toBe(400);
  });
});

describe('GET /admin/heritage-sites', () => {
  it('lista paginada que incluye despublicados y filtra por estado', async () => {
    const categoryId = await seedCategory();
    await create(validBody(categoryId, { name: 'Uno', status: 'published' }));
    await create(validBody(categoryId, { name: 'Dos' }));
    await create(validBody(categoryId, { name: 'Tres' }));

    const pagina = await request(app).get(`${BASE}?page=1&limit=2`).set('Authorization', admin);
    const publicados = await request(app).get(`${BASE}?status=published`).set('Authorization', admin);

    expect(pagina.status).toBe(200);
    expect(pagina.body.data.items).toHaveLength(2);
    expect(pagina.body.data.pagination).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 });
    expect(publicados.body.data.items).toHaveLength(1);
  });

  it('no mezcla negocios en la lista de sitios patrimoniales', async () => {
    await mongoose.connection.db!.collection('places').insertOne({
      type: 'business',
      name: 'Negocio',
      shortDescription: 'x',
      address: { line: 'a', city: 'b' },
      location: { type: 'Point', coordinates: [-76.6, 2.4] },
      categories: [new mongoose.Types.ObjectId()],
      openingHours: [],
      averageVisitMinutes: 10,
      ownerId: new mongoose.Types.ObjectId(),
      qr: { token: 'abc' },
      status: 'published',
      metrics: { averageRating: 0, totalRatings: 0, totalCheckins: 0, popularity: 0 },
    });

    const res = await request(app).get(BASE).set('Authorization', admin);

    expect(res.body.data.items).toHaveLength(0);
  });
});

describe('GET/PATCH /admin/heritage-sites/:id', () => {
  const seed = async () => {
    const categoryId = await seedCategory();
    const res = await create(validBody(categoryId));
    return { id: res.body.data.id as string, categoryId };
  };

  it('devuelve la ficha y responde 404 / 400 cuando no existe o el id es inválido', async () => {
    const { id } = await seed();

    const ok = await request(app).get(`${BASE}/${id}`).set('Authorization', admin);
    const noExiste = await request(app)
      .get(`${BASE}/665f1c2e9b1d8a0012a4c3d1`)
      .set('Authorization', admin);
    const invalido = await request(app).get(`${BASE}/xyz`).set('Authorization', admin);

    expect(ok.status).toBe(200);
    expect(ok.body.data.id).toBe(id);
    expect(noExiste.status).toBe(404);
    expect(invalido.status).toBe(400);
  });

  it('edita horarios, ubicación y fotos', async () => {
    const { id } = await seed();

    const res = await request(app)
      .patch(`${BASE}/${id}`)
      .set('Authorization', admin)
      .send({
        averageVisitMinutes: 90,
        location: { latitude: 2.5, longitude: -76.5 },
        photos: [{ url: 'https://cdn.example.com/a.jpg', alt: 'Fachada' }],
        openingHours: [{ weekday: 2, slots: [{ opensAt: '08:00', closesAt: '12:00' }, { opensAt: '14:00', closesAt: '18:00' }] }],
      });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      averageVisitMinutes: 90,
      location: { latitude: 2.5, longitude: -76.5 },
    });
    expect(res.body.data.photos).toHaveLength(1);
    expect(res.body.data.openingHours[0].slots).toHaveLength(2);
  });

  it('no permite cambiar el estado, el tipo ni el dueño por PATCH, ni un body vacío', async () => {
    const { id } = await seed();
    const patch = (body: Record<string, unknown>) =>
      request(app).patch(`${BASE}/${id}`).set('Authorization', admin).send(body);

    expect((await patch({ status: 'published' })).status).toBe(400);
    expect((await patch({ type: 'business' })).status).toBe(400);
    expect((await patch({ ownerId: id })).status).toBe(400);
    expect((await patch({})).status).toBe(400);
  });

  it('valida las categorías también al editar', async () => {
    const { id } = await seed();
    const soloNegocio = await seedCategory({ appliesTo: ['business'] });

    const res = await request(app)
      .patch(`${BASE}/${id}`)
      .set('Authorization', admin)
      .send({ categoryIds: [soloNegocio] });

    expect(res.status).toBe(400);
  });
});

describe('publish / unpublish', () => {
  it('despublicar conserva el documento y los check-ins; es idempotente y reversible', async () => {
    const categoryId = await seedCategory();
    const created = await create(validBody(categoryId, { status: 'published' }));
    const id = created.body.data.id as string;
    const placeId = new mongoose.Types.ObjectId(id);
    await mongoose.connection.db!.collection('places').updateOne(
      { _id: placeId },
      { $set: { 'metrics.totalCheckins': 7 } },
    );

    const unpublish = () => request(app).post(`${BASE}/${id}/unpublish`).set('Authorization', admin);
    const primera = await unpublish();
    const segunda = await unpublish();

    expect(primera.status).toBe(200);
    expect(primera.body.data.status).toBe('archived');
    expect(segunda.body.data.status).toBe('archived');
    const guardado = await mongoose.connection.db!.collection('places').findOne({ _id: placeId });
    expect(guardado).toMatchObject({ status: 'archived', metrics: { totalCheckins: 7 } });

    const publish = await request(app).post(`${BASE}/${id}/publish`).set('Authorization', admin);
    expect(publish.body.data.status).toBe('published');
  });

  it('exige administrador y responde 404 si no existe', async () => {
    const turista = await request(app)
      .post(`${BASE}/665f1c2e9b1d8a0012a4c3d1/publish`)
      .set('Authorization', tourist);
    const noExiste = await request(app)
      .post(`${BASE}/665f1c2e9b1d8a0012a4c3d1/unpublish`)
      .set('Authorization', admin);

    expect(turista.status).toBe(403);
    expect(noExiste.status).toBe(404);
  });
});
