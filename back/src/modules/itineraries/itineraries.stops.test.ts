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

/** TP-95: quitar parada y reemplazos. TP-89 y TP-93 se prueban en `itineraries.test.ts`. */
const app = createApp();
const DEVICE = '3f1a7c9e-5b2d-4e8a-9c41-0d6f2a7b8e15';
const OTHER_DEVICE = '9b2c4d6e-1a3f-4b5c-8d7e-0f1a2b3c4d5e';
// 2026-12-05 es sábado: un lugar que solo abre los lunes está cerrado ese día.
const PARAMETERS = { date: '2026-12-05', startTime: '10:00', endTime: '16:00' };
const MONDAY_ONLY = [{ weekday: 1, slots: [{ opensAt: '08:00', closesAt: '20:00' }] }];

beforeAll(startTestDatabase, 120_000);
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);

type Headers = Record<string, string>;
const owner: Headers = { 'X-Anonymous-Id': DEVICE };
const stranger: Headers = { 'X-Anonymous-Id': OTHER_DEVICE };

/** Ruta A-B-C (misma categoría) más un catálogo de candidatos para reemplazar B. */
const scenario = async () => {
  const museos = await seedCategory();
  const otra = await seedCategory();
  const route = {
    a: await seedPlace({ name: 'A', latitude: 2.4419, categories: [museos] }),
    b: await seedPlace({ name: 'B', latitude: 2.4487, categories: [museos] }),
    c: await seedPlace({ name: 'C', latitude: 2.4555, categories: [museos] }),
  };
  const candidates = {
    cercano: await seedPlace({ name: 'Cercano', latitude: 2.4492, categories: [museos] }),
    masLejano: await seedPlace({ name: 'MasLejano', latitude: 2.453, categories: [museos, otra] }),
    cerrado: await seedPlace({
      name: 'Cerrado',
      latitude: 2.4489,
      categories: [museos],
      openingHours: MONDAY_ONLY,
    }),
    otraCategoria: await seedPlace({ name: 'OtraCategoria', latitude: 2.4488, categories: [otra] }),
    lejos: await seedPlace({ name: 'Lejos', latitude: 2.6, categories: [museos] }),
    archivado: await seedPlace({
      name: 'Archivado',
      latitude: 2.4488,
      categories: [museos],
      status: 'archived',
    }),
  };
  const ids = [route.a, route.b, route.c].map((id) => id.toHexString());
  const saved = await request(app)
    .post('/api/v1/itineraries')
    .set(owner)
    .send({
      clientId: 'ruta-reemplazo-01',
      parameters: PARAMETERS,
      stops: ids.map((placeId) => ({ placeId })),
    });
  return { route, candidates, ids, itineraryId: saved.body.data.id as string };
};

const getRoute = (itineraryId: string) =>
  request(app).get(`/api/v1/itineraries/${itineraryId}`).set(owner);

const names = (res: { body: { data: { stops: { name: string }[] } } }) =>
  res.body.data.stops.map((stop) => stop.name);

describe('DELETE /itineraries/:id/stops/:placeId', () => {
  const remove = (itineraryId: string, placeId: string, headers: Headers = owner) =>
    request(app).delete(`/api/v1/itineraries/${itineraryId}/stops/${placeId}`).set(headers);

  it('quita la parada, renumera y recalcula duración y distancia', async () => {
    const { ids, itineraryId } = await scenario();
    const antes = await getRoute(itineraryId);

    const res = await remove(itineraryId, ids[1]!);

    expect(res.status).toBe(200);
    expect(names(res)).toEqual(['A', 'C']);
    expect(res.body.data.stops.map((s: { sortOrder: number }) => s.sortOrder)).toEqual([1, 2]);
    expect(res.body.data.totals.stops).toBe(2);
    expect(res.body.data.totals.durationMinutes).toBeLessThan(antes.body.data.totals.durationMinutes);
    expect(names(await getRoute(itineraryId))).toEqual(['A', 'C']);
  });

  it('permite dejar la ruta vacía con totales en cero', async () => {
    const { ids, itineraryId } = await scenario();

    for (const id of ids) {
      await remove(itineraryId, id);
    }
    const res = await getRoute(itineraryId);

    expect(res.body.data.stops).toEqual([]);
    expect(res.body.data.totals).toMatchObject({ stops: 0, distanceM: 0, durationMinutes: 0 });
  });

  it('404 si la parada no está, la ruta es de otro o no existe; 400 con id inválido', async () => {
    const { ids, itineraryId, candidates } = await scenario();

    const sinParada = await remove(itineraryId, candidates.cercano.toHexString());
    const ajena = await remove(itineraryId, ids[0]!, stranger);
    const inexistente = await remove(new mongoose.Types.ObjectId().toHexString(), ids[0]!);
    const invalido = await remove(itineraryId, 'xyz');

    expect(sinParada.status).toBe(404);
    expect(ajena.status).toBe(404);
    expect(inexistente.status).toBe(404);
    expect(invalido.status).toBe(400);
  });
});

describe('GET /itineraries/:id/stops/:placeId/replacements', () => {
  const suggest = (itineraryId: string, placeId: string, headers: Headers = owner) =>
    request(app)
      .get(`/api/v1/itineraries/${itineraryId}/stops/${placeId}/replacements`)
      .set(headers);

  it('sugiere lugares similares, cercanos y abiertos, ordenados por cercanía', async () => {
    const { ids, itineraryId, candidates } = await scenario();

    const res = await suggest(itineraryId, ids[1]!);

    expect(res.status).toBe(200);
    const found = res.body.data.candidates as { name: string; placeId: string; distanceM: number }[];
    expect(found.map((c) => c.name)).toEqual(['Cercano', 'MasLejano']);
    expect(found[0]!.placeId).toBe(candidates.cercano.toHexString());
    expect(found[0]!.distanceM).toBeLessThan(found[1]!.distanceM);
    expect(res.body.data.message).toBeUndefined();
  });

  it('excluye los de la ruta, cerrados, de otra categoría, lejanos y despublicados', async () => {
    const { ids, itineraryId } = await scenario();

    const res = await suggest(itineraryId, ids[1]!);
    const found = (res.body.data.candidates as { name: string }[]).map((c) => c.name);

    for (const excluido of ['A', 'B', 'C', 'Cerrado', 'OtraCategoria', 'Lejos', 'Archivado']) {
      expect(found).not.toContain(excluido);
    }
  });

  it('excluye un lugar con excepción de cierre en la fecha del plan', async () => {
    const { ids, itineraryId, candidates } = await scenario();
    await mongoose.connection.db!.collection('places').updateOne(
      { _id: candidates.cercano },
      { $set: { exceptions: [{ date: '2026-12-05', closed: true }] } },
    );

    const res = await suggest(itineraryId, ids[1]!);

    expect((res.body.data.candidates as { name: string }[]).map((c) => c.name)).toEqual([
      'MasLejano',
    ]);
  });

  it('no modifica la ruta', async () => {
    const { ids, itineraryId } = await scenario();
    const antes = await getRoute(itineraryId);

    await suggest(itineraryId, ids[1]!);
    const despues = await getRoute(itineraryId);

    expect(despues.body.data).toEqual(antes.body.data);
  });

  it('sin candidatos responde 200 con lista vacía y mensaje, sin romper la ruta', async () => {
    const { ids, itineraryId } = await scenario();
    await mongoose.connection.db!.collection('places').updateMany(
      { name: { $in: ['Cercano', 'MasLejano'] } },
      { $set: { status: 'archived' } },
    );

    const res = await suggest(itineraryId, ids[1]!);

    expect(res.status).toBe(200);
    expect(res.body.data.candidates).toEqual([]);
    expect(res.body.data.message).toEqual(expect.any(String));
    expect(names(await getRoute(itineraryId))).toEqual(['A', 'B', 'C']);
  });

  it('404 si la parada no está en la ruta o la ruta es de otro', async () => {
    const { ids, itineraryId, candidates } = await scenario();

    const sinParada = await suggest(itineraryId, candidates.cercano.toHexString());
    const ajena = await suggest(itineraryId, ids[1]!, stranger);

    expect(sinParada.status).toBe(404);
    expect(ajena.status).toBe(404);
  });
});

describe('POST /itineraries/:id/stops/:placeId/replace', () => {
  const replace = (
    itineraryId: string,
    placeId: string,
    newPlaceId: string,
    headers: Headers = owner,
  ) =>
    request(app)
      .post(`/api/v1/itineraries/${itineraryId}/stops/${placeId}/replace`)
      .set(headers)
      .send({ newPlaceId });

  it('sustituye en la misma posición y recalcula la ruta', async () => {
    const { ids, itineraryId, candidates } = await scenario();

    const res = await replace(itineraryId, ids[1]!, candidates.cercano.toHexString());

    expect(res.status).toBe(200);
    expect(names(res)).toEqual(['A', 'Cercano', 'C']);
    expect(res.body.data.stops.map((s: { sortOrder: number }) => s.sortOrder)).toEqual([1, 2, 3]);
    expect(res.body.data.stops[1].travelMinutes).toBeGreaterThan(0);
    expect(names(await getRoute(itineraryId))).toEqual(['A', 'Cercano', 'C']);
  });

  it('409 y ruta intacta si el lugar está cerrado, es de otra categoría, lejano, ya está en la ruta o despublicado', async () => {
    const { ids, itineraryId, candidates, route } = await scenario();

    for (const invalido of [
      candidates.cerrado,
      candidates.otraCategoria,
      candidates.lejos,
      candidates.archivado,
      route.c,
      new mongoose.Types.ObjectId(),
    ]) {
      const res = await replace(itineraryId, ids[1]!, invalido.toHexString());
      expect(res.status).toBe(409);
    }
    expect(names(await getRoute(itineraryId))).toEqual(['A', 'B', 'C']);
  });

  it('404 si la ruta es de otro; 400 con newPlaceId inválido', async () => {
    const { ids, itineraryId, candidates } = await scenario();

    const ajena = await replace(itineraryId, ids[1]!, candidates.cercano.toHexString(), stranger);
    const invalido = await replace(itineraryId, ids[1]!, 'xyz');

    expect(ajena.status).toBe(404);
    expect(invalido.status).toBe(400);
  });
});
