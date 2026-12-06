import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app';
import { bearerFor, seedTestActors, TEST_ACTOR_IDS } from '../../common/test/auth-helpers';
import { seedPlace } from '../../common/test/seed';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../../common/test/test-database';

const app = createApp();
const DEVICE = '3f1a7c9e-5b2d-4e8a-9c41-0d6f2a7b8e15';
const OTHER_DEVICE = '9b2c4d6e-1a3f-4b5c-8d7e-0f1a2b3c4d5e';

beforeAll(startTestDatabase, 120_000);
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);
beforeEach(seedTestActors);

const parameters = { date: '2026-12-05', startTime: '10:00', endTime: '16:00' };

/** Tres lugares en línea recta hacia el norte, ~750 m entre cada uno. */
const seedThree = async () => {
  const a = await seedPlace({ name: 'A', latitude: 2.4419, averageVisitMinutes: 30 });
  const b = await seedPlace({ name: 'B', latitude: 2.4487, averageVisitMinutes: 20 });
  const c = await seedPlace({ name: 'C', latitude: 2.4555, averageVisitMinutes: 10 });
  return [a, b, c].map((id) => id.toHexString());
};

const save = (body: Record<string, unknown>, headers: Record<string, string> = { 'X-Anonymous-Id': DEVICE }) =>
  request(app).post('/api/v1/itineraries').set(headers).send(body);

const body = (placeIds: string[], clientId = 'ruta-cliente-0001') => ({
  clientId,
  parameters,
  stops: placeIds.map((placeId) => ({ placeId })),
});

describe('POST /itineraries', () => {
  it('guarda una ruta anónima: calcula tiempos en el servidor y no guarda datos personales', async () => {
    const ids = await seedThree();

    const res = await save(body(ids));

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      clientId: 'ruta-cliente-0001',
      status: 'saved',
      optimizedByTsp: false,
      parameters: { durationMinutes: 360, startTime: '10:00', endTime: '16:00' },
      totals: { stops: 3 },
    });
    expect(res.body.data.stops.map((s: { name: string }) => s.name)).toEqual(['A', 'B', 'C']);
    expect(res.body.data.stops[0]).toMatchObject({ arrivalTime: '10:00', travelMinutes: 0, durationMinutes: 30 });
    expect(res.body.data.stops[1].travelMinutes).toBeGreaterThan(0);

    const stored = await mongoose.connection.db!.collection('itineraries').findOne({});
    expect(stored).toMatchObject({ origin: 'anonymous', anonymousId: DEVICE, ownerId: null });
  });

  it('guarda con cuenta usando el token (sin X-Anonymous-Id)', async () => {
    const ids = await seedThree();
    const accountId = TEST_ACTOR_IDS.tourist;

    const res = await save(body(ids), { Authorization: bearerFor('tourist', accountId) });

    expect(res.status).toBe(201);
    const stored = await mongoose.connection.db!.collection('itineraries').findOne({});
    expect(stored).toMatchObject({ origin: 'account', anonymousId: null });
    expect(stored?.ownerId.toHexString()).toBe(accountId.toHexString());
  });

  it('guardar dos veces la misma ruta no la duplica (201 y luego 200)', async () => {
    const ids = await seedThree();

    const primera = await save(body(ids));
    const segunda = await save(body(ids.slice(0, 2)));

    expect(primera.status).toBe(201);
    expect(segunda.status).toBe(200);
    expect(segunda.body.data.id).toBe(primera.body.data.id);
    expect(segunda.body.data.totals.stops).toBe(2);
    expect(await mongoose.connection.db!.collection('itineraries').countDocuments()).toBe(1);
  });

  it('el clientId de otra persona responde 404 y no se toca', async () => {
    const ids = await seedThree();
    await save(body(ids));

    const intruso = await save(body(ids.slice(0, 1)), { 'X-Anonymous-Id': OTHER_DEVICE });

    expect(intruso.status).toBe(404);
    const stored = await mongoose.connection.db!.collection('itineraries').findOne({});
    expect(stored?.totals.stops).toBe(3);
  });

  it('sin token ni X-Anonymous-Id responde 400', async () => {
    const ids = await seedThree();

    const res = await save(body(ids), {});

    expect(res.status).toBe(400);
  });

  it('rechaza más de 10 paradas, ventana mayor a 12 h y paradas repetidas con 400', async () => {
    const ids = await seedThree();
    const muchas = Array.from({ length: 11 }, () => new mongoose.Types.ObjectId().toHexString());

    const diez = await save(body(muchas));
    const ventana = await save({ ...body(ids), parameters: { ...parameters, startTime: '06:00', endTime: '19:00' } });
    const invertida = await save({ ...body(ids), parameters: { ...parameters, startTime: '16:00', endTime: '10:00' } });
    const repetidas = await save(body([ids[0]!, ids[0]!]));

    expect(diez.status).toBe(400);
    expect(ventana.status).toBe(400);
    expect(invertida.status).toBe(400);
    expect(repetidas.status).toBe(400);
  });

  it('acepta exactamente 12 h y exactamente 10 paradas', async () => {
    const ids = await Promise.all(
      Array.from({ length: 10 }, (_, i) => seedPlace({ name: `P${i}`, latitude: 2.44 + i * 0.001 })),
    );

    const res = await save({
      ...body(ids.map((id) => id.toHexString())),
      parameters: { ...parameters, startTime: '07:00', endTime: '19:00' },
    });

    expect(res.status).toBe(201);
    expect(res.body.data.totals.stops).toBe(10);
  });

  it('responde 409 si un lugar no existe o está despublicado', async () => {
    const [a] = await seedThree();
    const archivado = (await seedPlace({ name: 'Archivado', status: 'archived' })).toHexString();
    const inexistente = new mongoose.Types.ObjectId().toHexString();

    const archivadoRes = await save(body([a!, archivado]));
    const inexistenteRes = await save(body([a!, inexistente], 'ruta-cliente-0002'));

    expect(archivadoRes.status).toBe(409);
    expect(inexistenteRes.status).toBe(409);
    expect(await mongoose.connection.db!.collection('itineraries').countDocuments()).toBe(0);
  });

  it('un token inválido responde 401 aunque venga X-Anonymous-Id', async () => {
    const ids = await seedThree();

    const res = await save(body(ids), { Authorization: 'Bearer roto', 'X-Anonymous-Id': DEVICE });

    expect(res.status).toBe(401);
  });
});

describe('PUT /itineraries/:id/stops/order', () => {
  const saved = async () => {
    const ids = await seedThree();
    const res = await save(body(ids));
    return { ids, itinerary: res.body.data as { id: string; totals: { distanceM: number } } };
  };

  const reorder = (id: string, placeIds: string[], headers: Record<string, string> = { 'X-Anonymous-Id': DEVICE }) =>
    request(app).put(`/api/v1/itineraries/${id}/stops/order`).set(headers).send({ placeIds });

  it('guarda el orden elegido y recalcula horarios, tiempos y distancias', async () => {
    const { ids, itinerary } = await saved();
    const [a, b, c] = ids as [string, string, string];

    const res = await reorder(itinerary.id, [a, c, b]);

    expect(res.status).toBe(200);
    expect(res.body.data.stops.map((s: { name: string }) => s.name)).toEqual(['A', 'C', 'B']);
    expect(res.body.data.stops.map((s: { sortOrder: number }) => s.sortOrder)).toEqual([1, 2, 3]);
    expect(res.body.data.stops[0].arrivalTime).toBe('10:00');
    expect(res.body.data.totals.distanceM).toBeGreaterThan(itinerary.totals.distanceM);

    const stored = await mongoose.connection.db!.collection('itineraries').findOne({});
    expect(stored?.stops.map((s: { name: string }) => s.name)).toEqual(['A', 'C', 'B']);
  });

  it('no re-optimiza: el orden manual se conserva y optimizedByTsp no cambia', async () => {
    const { ids, itinerary } = await saved();
    const [a, b, c] = ids as [string, string, string];
    const manual = [c, a, b];

    const primera = await reorder(itinerary.id, manual);
    const releida = await reorder(itinerary.id, manual);

    expect(primera.body.data.optimizedByTsp).toBe(false);
    expect(releida.body.data.stops.map((s: { placeId: string }) => s.placeId)).toEqual(manual);
  });

  it('rechaza con 400 una lista que no es permutación de las paradas actuales', async () => {
    const { ids, itinerary } = await saved();
    const [a, b] = ids as [string, string, string];
    const ajeno = new mongoose.Types.ObjectId().toHexString();

    const faltante = await reorder(itinerary.id, [a, b]);
    const extra = await reorder(itinerary.id, [a, b, ajeno]);
    const repetida = await reorder(itinerary.id, [a, a, b]);

    expect(faltante.status).toBe(400);
    expect(extra.status).toBe(400);
    expect(repetida.status).toBe(400);
  });

  it('otra persona o dispositivo recibe 404; id inválido, 400', async () => {
    const { ids, itinerary } = await saved();

    const otro = await reorder(itinerary.id, ids, { 'X-Anonymous-Id': OTHER_DEVICE });
    const cuenta = await reorder(itinerary.id, ids, { Authorization: bearerFor('tourist', TEST_ACTOR_IDS.otherTourist) });
    const invalido = await reorder('xyz', ids);

    expect(otro.status).toBe(404);
    expect(cuenta.status).toBe(404);
    expect(invalido.status).toBe(400);
  });
});

describe('GET /itineraries (historial)', () => {
  const list = (query = '', headers: Record<string, string> = { 'X-Anonymous-Id': DEVICE }) =>
    request(app).get(`/api/v1/itineraries${query}`).set(headers);

  it('lista solo las rutas guardadas del dispositivo, paginadas y más recientes primero', async () => {
    const ids = await seedThree();
    for (const n of [1, 2, 3]) {
      await save(body(ids.slice(0, n), `ruta-cliente-000${n}`));
    }
    await save(body(ids, 'ruta-de-otro-0001'), { 'X-Anonymous-Id': OTHER_DEVICE });

    const pagina1 = await list('?page=1&limit=2');
    const pagina2 = await list('?page=2&limit=2');

    expect(pagina1.status).toBe(200);
    expect(pagina1.body.data.pagination).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 });
    expect(pagina1.body.data.items.map((i: { clientId: string }) => i.clientId)).toEqual([
      'ruta-cliente-0003',
      'ruta-cliente-0002',
    ]);
    expect(pagina2.body.data.items.map((i: { clientId: string }) => i.clientId)).toEqual([
      'ruta-cliente-0001',
    ]);
  });

  it('cada fila trae fecha, paradas, duración y distancia', async () => {
    const ids = await seedThree();
    await save(body(ids));

    const res = await list();

    expect(res.body.data.items[0]).toMatchObject({
      date: '2026-12-05',
      startTime: '10:00',
      endTime: '16:00',
      stops: 3,
    });
    expect(res.body.data.items[0].durationMinutes).toBeGreaterThan(0);
    expect(res.body.data.items[0].distanceM).toBeGreaterThan(0);
    expect(res.body.data.items[0].savedAt).toEqual(expect.any(String));
  });

  it('una cuenta ve solo sus rutas, separadas de las anónimas', async () => {
    const ids = await seedThree();
    const accountId = TEST_ACTOR_IDS.tourist;
    const auth = { Authorization: bearerFor('tourist', accountId) };
    await save(body(ids, 'ruta-de-cuenta-01'), auth);
    await save(body(ids, 'ruta-anonima-0001'));

    const cuenta = await list('', auth);
    const otraCuenta = await list('', { Authorization: bearerFor('tourist', TEST_ACTOR_IDS.otherTourist) });

    expect(cuenta.body.data.items.map((i: { clientId: string }) => i.clientId)).toEqual([
      'ruta-de-cuenta-01',
    ]);
    expect(otraCuenta.body.data.items).toHaveLength(0);
  });

  it('no lista las rutas que no están guardadas ni las borradas', async () => {
    const ids = await seedThree();
    await save(body(ids, 'ruta-guardada-01'));
    await save(body(ids, 'ruta-archivada-1'));
    await mongoose.connection.db!.collection('itineraries').updateOne(
      { clientId: 'ruta-archivada-1' },
      { $set: { status: 'archived' } },
    );

    const res = await list();

    expect(res.body.data.items.map((i: { clientId: string }) => i.clientId)).toEqual([
      'ruta-guardada-01',
    ]);
  });

  it('valida la paginación (400) y exige identificar al dispositivo (400)', async () => {
    expect((await list('?limit=500')).status).toBe(400);
    expect((await list('?page=0')).status).toBe(400);
    expect((await list('', {})).status).toBe(400);
  });
});

describe('GET /itineraries/:id', () => {
  const get = (id: string, headers: Record<string, string> = { 'X-Anonymous-Id': DEVICE }) =>
    request(app).get(`/api/v1/itineraries/${id}`).set(headers);

  it('recupera la ruta completa con ubicación de cada parada', async () => {
    const ids = await seedThree();
    const saved = await save(body(ids));

    const res = await get(saved.body.data.id);

    expect(res.status).toBe(200);
    expect(res.body.data.stops).toHaveLength(3);
    expect(res.body.data.stops[0].location).toEqual({ latitude: 2.4419, longitude: -76.6063 });
  });

  it('la ruta de otra persona o dispositivo responde 404', async () => {
    const ids = await seedThree();
    const saved = await save(body(ids));

    const otroDispositivo = await get(saved.body.data.id, { 'X-Anonymous-Id': OTHER_DEVICE });
    const otraCuenta = await get(saved.body.data.id, { Authorization: bearerFor('tourist', TEST_ACTOR_IDS.otherTourist) });
    const inexistente = await get(new mongoose.Types.ObjectId().toHexString());

    expect(otroDispositivo.status).toBe(404);
    expect(otraCuenta.status).toBe(404);
    expect(inexistente.status).toBe(404);
  });

  it('un id con formato inválido responde 400', async () => {
    expect((await get('no-es-un-id')).status).toBe(400);
  });
});

describe('DELETE /itineraries/:id', () => {
  const remove = (id: string, headers: Record<string, string> = { 'X-Anonymous-Id': DEVICE }) =>
    request(app).delete(`/api/v1/itineraries/${id}`).set(headers);

  const saved = async (headers?: Record<string, string>) => {
    const ids = await seedThree();
    const res = await save(body(ids), headers);
    return res.body.data.id as string;
  };

  it('responde 204 sin cuerpo y la ruta desaparece del historial y del detalle', async () => {
    const id = await saved();

    const res = await remove(id);

    expect(res.status).toBe(204);
    expect(res.body).toEqual({});
    const historial = await request(app).get('/api/v1/itineraries').set({ 'X-Anonymous-Id': DEVICE });
    expect(historial.body.data.items).toHaveLength(0);
    const detalle = await request(app).get(`/api/v1/itineraries/${id}`).set({ 'X-Anonymous-Id': DEVICE });
    expect(detalle.status).toBe(404);
  });

  it('es un borrado lógico: el documento queda con deletedAt', async () => {
    const id = await saved();

    await remove(id);

    const stored = await mongoose.connection.db!.collection('itineraries').findOne({});
    expect(stored?._id.toHexString()).toBe(id);
    expect(stored?.deletedAt).toBeInstanceOf(Date);
  });

  it('una cuenta elimina su ruta con el token', async () => {
    const auth = { Authorization: bearerFor('tourist', TEST_ACTOR_IDS.tourist) };
    const id = await saved(auth);

    expect((await remove(id, auth)).status).toBe(204);
  });

  it('la ruta de otra persona o dispositivo responde 404 y no se toca', async () => {
    const id = await saved();

    const otroDispositivo = await remove(id, { 'X-Anonymous-Id': OTHER_DEVICE });
    const otraCuenta = await remove(id, { Authorization: bearerFor('tourist', TEST_ACTOR_IDS.otherTourist) });
    const inexistente = await remove(new mongoose.Types.ObjectId().toHexString());

    expect(otroDispositivo.status).toBe(404);
    expect(otraCuenta.status).toBe(404);
    expect(inexistente.status).toBe(404);
    const stored = await mongoose.connection.db!.collection('itineraries').findOne({});
    expect(stored?.deletedAt ?? null).toBeNull();
  });

  it('eliminar dos veces responde 404 la segunda vez', async () => {
    const id = await saved();

    await remove(id);

    expect((await remove(id)).status).toBe(404);
  });

  it('volver a guardar el clientId de una ruta eliminada responde 404', async () => {
    const id = await saved();
    await remove(id);
    const ids = await seedThree();

    const res = await save(body(ids));

    expect(res.status).toBe(404);
    expect(await mongoose.connection.db!.collection('itineraries').countDocuments()).toBe(1);
  });

  it('un id inválido o la falta de X-Anonymous-Id responden 400', async () => {
    expect((await remove('no-es-un-id')).status).toBe(400);
    expect((await remove(new mongoose.Types.ObjectId().toHexString(), {})).status).toBe(400);
  });
});
