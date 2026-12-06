import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../app';
import { bearerFor, seedTestActors } from '../../common/test/auth-helpers';
import { deleteCacheKey, getCacheJson, setCacheJson } from '../../common/cache/cache';
import { seedPlace } from '../../common/test/seed';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../../common/test/test-database';

vi.mock('../../common/cache/cache', () => ({
  deleteCacheKey: vi.fn(),
  getCacheJson: vi.fn(),
  setCacheJson: vi.fn(),
}));

const app = createApp();
const admin = bearerFor('admin');
const tourist = bearerFor('tourist');

beforeAll(startTestDatabase, 120_000);
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);
beforeEach(seedTestActors);
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getCacheJson).mockImplementation(async () => null);
  vi.mocked(setCacheJson).mockImplementation(async () => false);
  vi.mocked(deleteCacheKey).mockResolvedValue(true);
});

const createCategory = (body: Record<string, unknown>, auth = admin) =>
  request(app).post('/api/v1/categories').set('Authorization', auth).send(body);

describe('POST /api/v1/categories', () => {
  it('crea una categoría y responde 201', async () => {
    const res = await createCategory({ code: 'museos', name: 'Museos', appliesTo: ['heritage'] });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      code: 'museos',
      name: 'Museos',
      appliesTo: ['heritage'],
      active: true,
      sortOrder: 0,
    });
    expect(res.body.data.id).toEqual(expect.any(String));
    expect(deleteCacheKey).toHaveBeenCalledWith('turipat:catalog:active-categories:v1:all');
    expect(deleteCacheKey).toHaveBeenCalledWith('turipat:catalog:active-categories:v1:heritage');
    expect(deleteCacheKey).toHaveBeenCalledWith('turipat:catalog:active-categories:v1:business');
  });

  it('asigna sortOrder consecutivo cuando no se indica', async () => {
    await createCategory({ code: 'a', name: 'A', appliesTo: ['business'] });
    const res = await createCategory({ code: 'b', name: 'B', appliesTo: ['business'] });

    expect(res.body.data.sortOrder).toBe(1);
  });

  it('responde 401 sin sesión y 403 si no es administrador', async () => {
    const body = { code: 'museos', name: 'Museos', appliesTo: ['heritage'] };

    const sinSesion = await request(app).post('/api/v1/categories').send(body);
    const turista = await createCategory(body, tourist);

    expect(sinSesion.status).toBe(401);
    expect(turista.status).toBe(403);
  });

  it('responde 409 si el código ya existe', async () => {
    const body = { code: 'museos', name: 'Museos', appliesTo: ['heritage'] };
    await createCategory(body);

    const res = await createCategory({ ...body, name: 'Otro nombre' });

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ success: false, error: { code: 'CONFLICT' } });
  });

  it('valida el body con Zod (código, appliesTo vacío) y responde 400', async () => {
    const codigo = await createCategory({ code: 'Con Mayúsculas', name: 'X', appliesTo: ['business'] });
    const vacio = await createCategory({ code: 'ok', name: 'X', appliesTo: [] });

    expect(codigo.status).toBe(400);
    expect(vacio.status).toBe(400);
    expect(vacio.body).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });
});

describe('GET /api/v1/categories (pública)', () => {
  it('sin sesión devuelve solo las activas, ordenadas por sortOrder', async () => {
    await createCategory({ code: 'segunda', name: 'Segunda', appliesTo: ['business'], sortOrder: 2 });
    await createCategory({ code: 'primera', name: 'Primera', appliesTo: ['heritage'], sortOrder: 1 });
    await createCategory({ code: 'oculta', name: 'Oculta', appliesTo: ['business'], active: false });

    const res = await request(app).get('/api/v1/categories');

    expect(res.status).toBe(200);
    expect(res.body.data.map((c: { code: string }) => c.code)).toEqual(['primera', 'segunda']);
    expect(getCacheJson).toHaveBeenCalledWith('turipat:catalog:active-categories:v1:all');
    expect(setCacheJson).toHaveBeenCalledWith(
      'turipat:catalog:active-categories:v1:all',
      expect.arrayContaining([expect.objectContaining({ code: 'primera' })]),
      600,
    );
  });

  it('filtra por tipo de lugar con ?appliesTo', async () => {
    await createCategory({ code: 'patrimonio', name: 'Patrimonio', appliesTo: ['heritage'] });
    await createCategory({ code: 'comercio', name: 'Comercio', appliesTo: ['business'] });
    await createCategory({ code: 'ambas', name: 'Ambas', appliesTo: ['heritage', 'business'] });

    const res = await request(app).get('/api/v1/categories?appliesTo=heritage');

    expect(res.body.data.map((c: { code: string }) => c.code).sort()).toEqual(['ambas', 'patrimonio']);
    expect(getCacheJson).toHaveBeenCalledWith('turipat:catalog:active-categories:v1:heritage');
    expect(setCacheJson).toHaveBeenCalledWith(
      'turipat:catalog:active-categories:v1:heritage',
      expect.arrayContaining([expect.objectContaining({ code: 'patrimonio' })]),
      600,
    );
  });

  it('sirve un resultado cacheado y rehidrata sus fechas', async () => {
    const cachedCategory = {
      id: 'cached-category',
      code: 'cache',
      name: 'Desde caché',
      description: null,
      icon: null,
      appliesTo: ['heritage'],
      sortOrder: 1,
      active: true,
      createdAt: '2026-11-19T10:00:00.000Z',
      updatedAt: '2026-11-19T10:00:00.000Z',
    };
    vi.mocked(getCacheJson).mockResolvedValueOnce([cachedCategory] as never);

    const res = await request(app).get('/api/v1/categories?appliesTo=heritage');

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([cachedCategory]);
    expect(setCacheJson).not.toHaveBeenCalled();
  });

  it('rechaza un appliesTo desconocido con 400', async () => {
    const res = await request(app).get('/api/v1/categories?appliesTo=otro');

    expect(res.status).toBe(400);
  });
});

describe('GET /api/v1/admin/categories', () => {
  it('incluye las desactivadas para el administrador y 403 para el turista', async () => {
    await createCategory({ code: 'oculta', name: 'Oculta', appliesTo: ['business'], active: false });

    const res = await request(app).get('/api/v1/admin/categories').set('Authorization', admin);
    const prohibido = await request(app).get('/api/v1/admin/categories').set('Authorization', tourist);

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    expect(prohibido.status).toBe(403);
  });

  it('trae placesCount: lugares no borrados de cualquier estado que usan cada categoría', async () => {
    const museos = (await createCategory({ code: 'museos', name: 'Museos', appliesTo: ['heritage'] }))
      .body.data.id as string;
    const cafes = (await createCategory({ code: 'cafes', name: 'Cafés', appliesTo: ['business'] }))
      .body.data.id as string;
    await createCategory({ code: 'vacia', name: 'Vacía', appliesTo: ['heritage'] });
    const museosId = new mongoose.Types.ObjectId(museos);
    const cafesId = new mongoose.Types.ObjectId(cafes);
    await seedPlace({ name: 'Museo publicado', categories: [museosId] });
    await seedPlace({ name: 'Museo en borrador', categories: [museosId], status: 'draft' });
    await seedPlace({ name: 'Museo café', categories: [museosId, cafesId] });
    const borrado = await seedPlace({ name: 'Museo borrado', categories: [museosId] });
    await mongoose.connection.db!.collection('places').updateOne(
      { _id: borrado },
      { $set: { deletedAt: new Date() } },
    );

    const res = await request(app).get('/api/v1/admin/categories').set('Authorization', admin);

    const counts = Object.fromEntries(
      (res.body.data as { code: string; placesCount: number }[]).map((c) => [c.code, c.placesCount]),
    );
    expect(counts).toEqual({ museos: 3, cafes: 1, vacia: 0 });
  });

  it('la lista pública no expone placesCount', async () => {
    await createCategory({ code: 'museos', name: 'Museos', appliesTo: ['heritage'] });

    const res = await request(app).get('/api/v1/categories');

    expect(res.body.data[0]).not.toHaveProperty('placesCount');
  });
});

describe('PATCH /api/v1/categories/:id', () => {
  const patch = (id: string, body: Record<string, unknown>, auth = admin) =>
    request(app).patch(`/api/v1/categories/${id}`).set('Authorization', auth).send(body);

  const seed = async () => {
    const res = await createCategory({ code: 'museos', name: 'Museos', appliesTo: ['heritage'] });
    return res.body.data.id as string;
  };

  it('edita nombre y orden', async () => {
    const id = await seed();

    const res = await patch(id, { name: 'Museos y galerías', sortOrder: 5 });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ code: 'museos', name: 'Museos y galerías', sortOrder: 5 });
    expect(deleteCacheKey).toHaveBeenCalledWith('turipat:catalog:active-categories:v1:all');
    expect(deleteCacheKey).toHaveBeenCalledWith('turipat:catalog:active-categories:v1:heritage');
    expect(deleteCacheKey).toHaveBeenCalledWith('turipat:catalog:active-categories:v1:business');
  });

  it('no permite cambiar el código (400) y no lo modifica', async () => {
    const id = await seed();

    const res = await patch(id, { code: 'otro' });

    expect(res.status).toBe(400);
    const guardada = await mongoose.connection.db?.collection('categories').findOne({});
    expect(guardada?.code).toBe('museos');
  });

  it('desactivar no borra la categoría ni los lugares que la usan', async () => {
    const id = await seed();
    const categoryId = new mongoose.Types.ObjectId(id);
    const places = mongoose.connection.db?.collection('places');
    await places?.insertOne({
      type: 'heritage',
      name: 'Museo',
      shortDescription: 'Museo',
      address: { line: 'Calle 1', city: 'Popayán' },
      location: { type: 'Point', coordinates: [-76.6, 2.44] },
      categories: [categoryId],
      openingHours: [],
      averageVisitMinutes: 30,
      ownerId: null,
      qr: null,
      status: 'published',
      metrics: { averageRating: 0, totalRatings: 0, totalCheckins: 0, popularity: 0 },
    });

    const res = await patch(id, { active: false });

    expect(res.status).toBe(200);
    expect(res.body.data.active).toBe(false);
    expect(await places?.countDocuments({ categories: categoryId })).toBe(1);
    const publica = await request(app).get('/api/v1/categories');
    expect(publica.body.data).toHaveLength(0);
  });

  it('responde 404 si no existe, 400 con id inválido y 400 con body vacío', async () => {
    const id = await seed();

    const noExiste = await patch('665f1c2e9b1d8a0012a4c3d1', { name: 'X' });
    const idInvalido = await patch('no-es-un-id', { name: 'X' });
    const vacio = await patch(id, {});

    expect(noExiste.status).toBe(404);
    expect(idInvalido.status).toBe(400);
    expect(vacio.status).toBe(400);
  });

  it('responde 403 al turista', async () => {
    const id = await seed();

    const res = await patch(id, { name: 'X' }, tourist);

    expect(res.status).toBe(403);
  });
});
