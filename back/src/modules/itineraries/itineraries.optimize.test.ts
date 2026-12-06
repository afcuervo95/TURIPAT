import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app';
import { seedCategory, seedPlace } from '../../common/test/seed';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../../common/test/test-database';

const app = createApp();
const owner = { 'X-Anonymous-Id': '3f1a7c9e-5b2d-4e8a-9c41-0d6f2a7b8e15' };
const stranger = { 'X-Anonymous-Id': '9b2c4d6e-1a3f-4b5c-8d7e-0f1a2b3c4d5e' };

beforeAll(startTestDatabase, 120_000);
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);

const itineraries = () => mongoose.connection.db!.collection('itineraries');

/** Cuatro lugares en línea recta hacia el norte (~750 m entre cada uno), con categoría «Museos». */
const seedLine = async () => {
  const museos = await seedCategory({ name: 'Museos' });
  const ids: Record<'A' | 'B' | 'C' | 'D', string> = { A: '', B: '', C: '', D: '' };
  const latitudes = { A: 2.4419, B: 2.4487, C: 2.4555, D: 2.4623 };
  for (const [name, latitude] of Object.entries(latitudes) as ['A' | 'B' | 'C' | 'D', number][]) {
    ids[name] = (
      await seedPlace({ name, latitude, categories: [museos], averageVisitMinutes: 20 })
    ).toHexString();
  }
  return { ids, museos: museos.toHexString() };
};

const saveRoute = async (placeIds: string[], parameters: Record<string, unknown> = {}) => {
  const res = await request(app)
    .post('/api/v1/itineraries')
    .set(owner)
    .send({
      clientId: 'ruta-optimizar-01',
      parameters: { date: '2026-12-05', startTime: '09:00', endTime: '18:00', ...parameters },
      stops: placeIds.map((placeId) => ({ placeId })),
    });
  expect(res.status).toBe(201);
  return res.body.data as { id: string; totals: { distanceM: number } };
};

const optimize = (id: string, headers = owner) =>
  request(app).post(`/api/v1/itineraries/${id}/optimize`).set(headers);

const names = (stops: { name: string }[]) => stops.map((stop) => stop.name);

describe('POST /itineraries/:id/optimize', () => {
  it('reordena con el TSP, recalcula totales y marca la ruta como optimizada', async () => {
    const { ids } = await seedLine();
    const saved = await saveRoute([ids.C, ids.A, ids.D, ids.B]);

    const res = await optimize(saved.id);

    expect(res.status).toBe(200);
    expect([
      ['A', 'B', 'C', 'D'],
      ['D', 'C', 'B', 'A'],
    ]).toContainEqual(names(res.body.data.stops));
    expect(res.body.data.stops.map((s: { sortOrder: number }) => s.sortOrder)).toEqual([
      1, 2, 3, 4,
    ]);
    expect(res.body.data.totals.distanceM).toBeLessThan(saved.totals.distanceM);
    expect(res.body.data.optimizedByTsp).toBe(true);
    expect(res.body.data.optimizedAt).toEqual(expect.any(String));

    const stored = await itineraries().findOne({});
    expect(stored?.optimizedByTsp).toBe(true);
    expect(stored?.totals.distanceM).toBe(res.body.data.totals.distanceM);
  });

  it('con origen empieza por la parada más cercana a él', async () => {
    const { ids } = await seedLine();
    const saved = await saveRoute([ids.A, ids.B, ids.C, ids.D], {
      originLocation: { latitude: 2.47, longitude: -76.6063 },
    });

    const res = await optimize(saved.id);

    expect(names(res.body.data.stops)).toEqual(['D', 'C', 'B', 'A']);
  });

  it('reordenar a mano después de optimizar deja la ruta como no optimizada', async () => {
    const { ids } = await seedLine();
    const saved = await saveRoute([ids.C, ids.A, ids.D, ids.B]);
    await optimize(saved.id);

    const res = await request(app)
      .put(`/api/v1/itineraries/${saved.id}/stops/order`)
      .set(owner)
      .send({ placeIds: [ids.D, ids.A, ids.C, ids.B] });

    expect(res.body.data.optimizedByTsp).toBe(false);
    expect(res.body.data.optimizedAt).toBeNull();
    expect(names(res.body.data.stops)).toEqual(['D', 'A', 'C', 'B']);
  });

  it('responde 409 y no cambia la ruta si ningún orden cumple los horarios', async () => {
    const { ids } = await seedLine();
    const saved = await saveRoute([ids.B, ids.A]);
    // A cierra justo ese día: ningún orden permite visitarla.
    await mongoose.connection
      .db!.collection('places')
      .updateOne(
        { _id: new mongoose.Types.ObjectId(ids.A) },
        { $set: { exceptions: [{ date: '2026-12-05', closed: true }] } },
      );

    const res = await optimize(saved.id);

    expect(res.status).toBe(409);
    const stored = await itineraries().findOne({});
    expect(stored?.stops.map((s: { name: string }) => s.name)).toEqual(['B', 'A']);
    expect(stored?.optimizedByTsp).toBe(false);
  });

  it('responde 409 si una parada ya no está publicada', async () => {
    const { ids } = await seedLine();
    const saved = await saveRoute([ids.B, ids.A]);
    await mongoose.connection
      .db!.collection('places')
      .updateOne({ _id: new mongoose.Types.ObjectId(ids.A) }, { $set: { status: 'archived' } });

    expect((await optimize(saved.id)).status).toBe(409);
  });

  it('la ruta de otro dispositivo responde 404; id inválido, 400', async () => {
    const { ids } = await seedLine();
    const saved = await saveRoute([ids.B, ids.A]);

    expect((await optimize(saved.id, stranger)).status).toBe(404);
    expect((await optimize(new mongoose.Types.ObjectId().toHexString())).status).toBe(404);
    expect((await optimize('xyz')).status).toBe(400);
  });
});

describe('GET /itineraries/:id para montar la ruta en el mapa', () => {
  it('trae paradas en orden con coordenadas, categorías con nombre, tramos y totales', async () => {
    const { ids, museos } = await seedLine();
    const saved = await saveRoute([ids.A, ids.B, ids.C]);

    const res = await request(app).get(`/api/v1/itineraries/${saved.id}`).set(owner);

    expect(res.status).toBe(200);
    const [first, second] = res.body.data.stops;
    expect(first).toMatchObject({
      sortOrder: 1,
      name: 'A',
      location: { latitude: 2.4419, longitude: -76.6063 },
      categories: [{ id: museos, name: 'Museos' }],
      arrivalTime: '09:00',
      distanceM: 0,
      travelMinutes: 0,
    });
    expect(second.distanceM).toBeGreaterThan(700);
    expect(second.travelMinutes).toBeGreaterThan(0);

    const { totals } = res.body.data;
    const stops = res.body.data.stops as {
      durationMinutes: number;
      travelMinutes: number;
      distanceM: number;
    }[];
    expect(totals.stops).toBe(3);
    expect(totals.distanceM).toBe(stops.reduce((sum, s) => sum + s.distanceM, 0));
    // Totales reales: visitas + traslados.
    expect(totals.durationMinutes).toBe(
      stops.reduce((sum, s) => sum + s.durationMinutes + s.travelMinutes, 0),
    );
  });
});

describe('GET /itineraries/:id/stops/:placeId/directions', () => {
  const directions = (id: string, placeId: string, headers = owner) =>
    request(app).get(`/api/v1/itineraries/${id}/stops/${placeId}/directions`).set(headers);

  it('devuelve las coordenadas exactas y los enlaces de navegación a pie', async () => {
    const { ids } = await seedLine();
    const saved = await saveRoute([ids.A, ids.B]);

    const res = await directions(saved.id, ids.B);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      placeId: ids.B,
      name: 'B',
      destination: { latitude: 2.4487, longitude: -76.6063 },
      previous: { latitude: 2.4419, longitude: -76.6063 },
      links: {
        googleMaps:
          'https://www.google.com/maps/dir/?api=1&destination=2.4487,-76.6063&travelmode=walking',
        waze: 'https://waze.com/ul?ll=2.4487,-76.6063&navigate=yes',
        appleMaps: 'https://maps.apple.com/?daddr=2.4487,-76.6063&dirflg=w',
      },
    });
  });

  it('la primera parada sin origen no tiene tramo anterior', async () => {
    const { ids } = await seedLine();
    const saved = await saveRoute([ids.A, ids.B]);

    const res = await directions(saved.id, ids.A);

    expect(res.body.data.previous).toBeNull();
  });

  it('404 si la parada no está en la ruta o la ruta es de otro; 400 con id inválido', async () => {
    const { ids } = await seedLine();
    const saved = await saveRoute([ids.A, ids.B]);

    expect((await directions(saved.id, ids.C)).status).toBe(404);
    expect((await directions(saved.id, ids.A, stranger)).status).toBe(404);
    expect((await directions(saved.id, 'xyz')).status).toBe(400);
  });
});
