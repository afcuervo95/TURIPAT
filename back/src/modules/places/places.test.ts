import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../app';
import { closeTestDb, connectTestDb, resetTestDb } from '../../common/db/test-db';

const app = createApp();

// --- Fixtures: 8 lugares alrededor de la Plaza de Bolívar de Pereira ---------
// publicados (heritage + business), uno lejano, uno draft (no debe aparecer) y los
// invisibles para la ficha pública: pausado, archivado y borrado lógico.

const categoryId = new mongoose.Types.ObjectId();
const inactiveCategoryId = new mongoose.Types.ObjectId();
const ownerId = new mongoose.Types.ObjectId();
const point = (lng: number, lat: number) => ({ type: 'Point' as const, coordinates: [lng, lat] });

const place = (overrides: Record<string, unknown>): Record<string, unknown> => ({
  shortDescription: 'Lugar de prueba para el listado',
  address: { line: 'Calle 1 #2-3', city: 'Pereira' },
  categories: [categoryId],
  // Día 1 con tramo y día 7 cerrado (sin tramos): cubre ambos casos de la ficha.
  openingHours: [
    { weekday: 1, slots: [{ opensAt: '08:00', closesAt: '18:00' }] },
    { weekday: 7, slots: [] },
  ],
  averageVisitMinutes: 30,
  metrics: { averageRating: 4.5, totalRatings: 10, totalCheckins: 50, popularity: 0.5 },
  ownerId: null,
  qr: null,
  ...overrides,
});

const fixtures = [
  // 0 m del origen.
  place({
    _id: new mongoose.Types.ObjectId('656000000000000000000001'),
    type: 'heritage',
    name: 'Plaza de Bolívar',
    location: point(-75.6946, 4.8143),
    status: 'published',
    exceptions: [{ date: '2026-12-25', closed: true }],
    metrics: { averageRating: 4.7, totalRatings: 48, totalCheckins: 320, popularity: 0.5 },
  }),
  // ~40 m del origen.
  place({
    _id: new mongoose.Types.ObjectId('656000000000000000000002'),
    type: 'business',
    name: 'Café Patrimonio',
    // Incluye una categoría desactivada: la ficha conserva su nombre (§5.3).
    categories: [categoryId, inactiveCategoryId],
    location: point(-75.6944, 4.8146),
    status: 'published',
    ownerId,
    qr: { token: 'QRCFE0001', version: 1, generatedAt: new Date(), active: true },
    metrics: { averageRating: 4.6, totalRatings: 32, totalCheckins: 118, popularity: 0.95 },
  }),
  // ~515 m del origen.
  place({
    _id: new mongoose.Types.ObjectId('656000000000000000000003'),
    type: 'heritage',
    name: 'Viaducto César Gaviria',
    location: point(-75.6907, 4.8118),
    status: 'published',
    metrics: { averageRating: 4.5, totalRatings: 19, totalCheckins: 260, popularity: 0.2 },
  }),
  // ~6 km del origen: solo entra con un radio grande.
  place({
    _id: new mongoose.Types.ObjectId('656000000000000000000004'),
    type: 'business',
    name: 'Mirador lejano',
    location: point(-75.65, 4.78),
    status: 'published',
    ownerId,
    qr: { token: 'QRMIR0002', version: 1, generatedAt: new Date(), active: true },
    metrics: { averageRating: 4.0, totalRatings: 5, totalCheckins: 20, popularity: 0.8 },
  }),
  // Cerca del origen pero draft: no debe aparecer nunca en el listado público.
  place({
    _id: new mongoose.Types.ObjectId('656000000000000000000005'),
    type: 'heritage',
    name: 'Borrador oculto',
    location: point(-75.6946, 4.8142),
    status: 'draft',
    metrics: { averageRating: 0, totalRatings: 0, totalCheckins: 0, popularity: 1 },
  }),
  // Pausado: existe pero la ficha pública responde 404.
  place({
    _id: new mongoose.Types.ObjectId('656000000000000000000006'),
    type: 'heritage',
    name: 'Museo pausado',
    location: point(-75.6942, 4.8145),
    status: 'paused',
    metrics: { averageRating: 3, totalRatings: 2, totalCheckins: 4, popularity: 0.1 },
  }),
  // Archivado: tampoco es visible públicamente.
  place({
    _id: new mongoose.Types.ObjectId('656000000000000000000007'),
    type: 'heritage',
    name: 'Galería archivada',
    location: point(-75.694, 4.8144),
    status: 'archived',
    metrics: { averageRating: 2, totalRatings: 1, totalCheckins: 2, popularity: 0.05 },
  }),
  // Borrado lógico: publicado pero con deletedAt → tampoco responde la ficha.
  place({
    _id: new mongoose.Types.ObjectId('656000000000000000000008'),
    type: 'heritage',
    name: 'Local borrado',
    location: point(-75.6938, 4.8143),
    status: 'published',
    deletedAt: new Date(),
    metrics: { averageRating: 0, totalRatings: 0, totalCheckins: 0, popularity: 0 },
  }),
];

const ORIGIN = '-75.6946,4.8143';

// Categorías del catálogo: el lugar conserva su nombre aunque se desactive (§5.3).
const categoryFixtures = [
  {
    _id: categoryId,
    code: 'artesania',
    name: 'Artesanía',
    appliesTo: ['heritage', 'business'],
    sortOrder: 0,
    active: true,
  },
  {
    _id: inactiveCategoryId,
    code: 'gastronomia',
    name: 'Gastronomía',
    appliesTo: ['heritage', 'business'],
    sortOrder: 1,
    active: false,
  },
];

beforeAll(async () => {
  await connectTestDb();
  await resetTestDb({ places: fixtures, categories: categoryFixtures });
});

afterAll(async () => {
  await closeTestDb();
});

describe('GET /api/v1/places con near (T01: nombre, tipo, distancia)', () => {
  it('responde 200 con los publicados ordenados por distancia y distanceM entero', async () => {
    const res = await request(app).get(`/api/v1/places?near=${ORIGIN}&radiusM=1000`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.pagination).toEqual({ page: 1, limit: 20, total: 3, totalPages: 1 });

    const names = res.body.data.items.map((item: { name: string }) => item.name);
    expect(names).toEqual(['Plaza de Bolívar', 'Café Patrimonio', 'Viaducto César Gaviria']);

    const [first, second, third] = res.body.data.items;
    expect(first).toMatchObject({ type: 'heritage', name: 'Plaza de Bolívar', distanceM: 0 });
    expect(second).toMatchObject({ type: 'business', name: 'Café Patrimonio' });
    expect(second.distanceM).toBeGreaterThan(0);
    expect(second.distanceM).toBeLessThan(100);
    expect(Number.isInteger(second.distanceM)).toBe(true);
    expect(third.distanceM).toBeGreaterThan(300);
    expect(third.distanceM).toBeLessThan(800);
  });

  it('respeta radiusM: con 200 m se cae el Viaducto', async () => {
    const res = await request(app).get(`/api/v1/places?near=${ORIGIN}&radiusM=200`);

    expect(res.status).toBe(200);
    const names = res.body.data.items.map((item: { name: string }) => item.name);
    expect(names).toEqual(['Plaza de Bolívar', 'Café Patrimonio']);
  });

  it('nunca lista lugares que no están published', async () => {
    const res = await request(app).get(`/api/v1/places?near=${ORIGIN}&radiusM=10000`);

    const names = res.body.data.items.map((item: { name: string }) => item.name);
    expect(names).not.toContain('Borrador oculto');
  });

  it('sin radiusM usa el radio por defecto (5000 m)', async () => {
    const res = await request(app).get(`/api/v1/places?near=${ORIGIN}`);

    expect(res.status).toBe(200);
    const names = res.body.data.items.map((item: { name: string }) => item.name);
    expect(names).toContain('Viaducto César Gaviria');
    expect(names).not.toContain('Mirador lejano'); // está a ~6 km
    expect(res.body.data.pagination.total).toBe(3);
  });
});

describe('GET /api/v1/places sin near (sin ubicación del usuario)', () => {
  it('responde 200 sin distanceM, ordenado por popularidad', async () => {
    const res = await request(app).get('/api/v1/places');

    expect(res.status).toBe(200);
    const names = res.body.data.items.map((item: { name: string }) => item.name);
    // popularidad: Café 0.95 · Mirador 0.8 · Plaza 0.5 · Viaducto 0.2 (el draft no cuenta)
    expect(names).toEqual([
      'Café Patrimonio',
      'Mirador lejano',
      'Plaza de Bolívar',
      'Viaducto César Gaviria',
    ]);
    expect(res.body.data.pagination.total).toBe(4);

    for (const item of res.body.data.items) {
      expect(item).not.toHaveProperty('distanceM');
      expect(Object.keys(item).sort()).toEqual(['_id', 'name', 'type']);
    }
  });
});

describe('GET /api/v1/places paginación (contrato §1.3)', () => {
  it('pagina con page/limit y reporta el total completo', async () => {
    const res = await request(app).get('/api/v1/places?limit=2&page=2');

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(2);
    expect(res.body.data.pagination).toEqual({ page: 2, limit: 2, total: 4, totalPages: 2 });
  });

  it('una página fuera de rango devuelve items vacío con 200, no 404', async () => {
    const res = await request(app).get('/api/v1/places?limit=2&page=99');

    expect(res.status).toBe(200);
    expect(res.body.data.items).toEqual([]);
    expect(res.body.data.pagination).toEqual({ page: 99, limit: 2, total: 4, totalPages: 2 });
  });
});

describe('GET /api/v1/places validación de query', () => {
  it('rechaza near con formato inválido', async () => {
    const res = await request(app).get('/api/v1/places?near=basura');

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } });
  });

  it('rechaza coordenadas fuera de rango', async () => {
    const res = await request(app).get('/api/v1/places?near=-75.6,95');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rechaza radiusM sin near', async () => {
    const res = await request(app).get('/api/v1/places?radiusM=200');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rechaza radiusM por encima del máximo del contrato', async () => {
    const res = await request(app).get(`/api/v1/places?near=${ORIGIN}&radiusM=60000`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rechaza una paginación fuera de rango', async () => {
    const res = await request(app).get('/api/v1/places?limit=0');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/v1/places/:id ficha pública (mockup 10 · T07)', () => {
  const PLAZA = '656000000000000000000001';
  const CAFE = '656000000000000000000002';

  it('responde 200 con el payload completo de la ficha', async () => {
    const res = await request(app).get(`/api/v1/places/${PLAZA}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual({
      _id: PLAZA,
      type: 'heritage',
      name: 'Plaza de Bolívar',
      categories: [{ id: categoryId.toHexString(), name: 'Artesanía' }],
      address: { line: 'Calle 1 #2-3', city: 'Pereira' },
      openingHours: [
        { weekday: 1, slots: [{ opensAt: '08:00', closesAt: '18:00' }] },
        { weekday: 7, slots: [] },
      ],
      exceptions: [{ date: '2026-12-25', closed: true }],
      rating: { average: 4.7, total: 48 },
    });
  });

  it('devuelve categories con el nombre resuelto, no solo ids', async () => {
    const res = await request(app).get(`/api/v1/places/${PLAZA}`);

    expect(res.body.data.categories).toEqual([
      { id: categoryId.toHexString(), name: 'Artesanía' },
    ]);
  });

  it('rating sale de metrics.averageRating y metrics.totalRatings', async () => {
    const res = await request(app).get(`/api/v1/places/${PLAZA}`);

    expect(res.body.data.rating).toEqual({ average: 4.7, total: 48 });
  });

  it('conserva openingHours (día cerrado = slots: []) y exceptions tal cual', async () => {
    const res = await request(app).get(`/api/v1/places/${PLAZA}`);

    expect(res.body.data.openingHours).toEqual([
      { weekday: 1, slots: [{ opensAt: '08:00', closesAt: '18:00' }] },
      { weekday: 7, slots: [] },
    ]);
    expect(res.body.data.exceptions).toEqual([{ date: '2026-12-25', closed: true }]);
  });

  it('responde 404 para un lugar en draft (no se filtra existencia)', async () => {
    const res = await request(app).get('/api/v1/places/656000000000000000000005');

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ success: false, error: { code: 'NOT_FOUND' } });
  });

  it('responde 404 para un lugar paused', async () => {
    const res = await request(app).get('/api/v1/places/656000000000000000000006');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('responde 404 para un lugar archived', async () => {
    const res = await request(app).get('/api/v1/places/656000000000000000000007');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('responde 404 para un lugar borrado lógicamente', async () => {
    const res = await request(app).get('/api/v1/places/656000000000000000000008');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('responde 404 para un id válido que no tiene documento', async () => {
    const res = await request(app).get('/api/v1/places/6560000000000000000000ff');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('responde 400 VALIDATION_ERROR para un id mal formado', async () => {
    const res = await request(app).get('/api/v1/places/esto-no-es-un-id');

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ success: false, error: { code: 'VALIDATION_ERROR' } });
  });

  it('no expone ownerId, qr, createdById ni deletedAt', async () => {
    // Café Patrimonio sí los tiene en el documento: la ficha pública no los filtra.
    const res = await request(app).get(`/api/v1/places/${CAFE}`);

    for (const field of ['ownerId', 'qr', 'createdById', 'deletedAt']) {
      expect(res.body.data).not.toHaveProperty(field);
    }
  });

  it('una categoría desactivada conserva su nombre en la ficha', async () => {
    const res = await request(app).get(`/api/v1/places/${CAFE}`);

    expect(res.body.data.categories).toEqual([
      { id: categoryId.toHexString(), name: 'Artesanía' },
      { id: inactiveCategoryId.toHexString(), name: 'Gastronomía' },
    ]);
  });

  it('usa _id (no id) e incluye type del lugar', async () => {
    const res = await request(app).get(`/api/v1/places/${CAFE}`);

    expect(res.body.data._id).toBe(CAFE);
    expect(res.body.data).not.toHaveProperty('id');
    expect(res.body.data.type).toBe('business');
  });
});
