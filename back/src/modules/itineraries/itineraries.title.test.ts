import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app';
import { seedPlace } from '../../common/test/seed';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../../common/test/test-database';

const app = createApp();
const DEVICE = '3f1a7c9e-5b2d-4e8a-9c41-0d6f2a7b8e15';
const owner = { 'X-Anonymous-Id': DEVICE };

beforeAll(startTestDatabase, 120_000);
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);

const seedTwo = async () => {
  const a = await seedPlace({ name: 'A', latitude: 2.4419 });
  const b = await seedPlace({ name: 'B', latitude: 2.4487 });
  return [a, b].map((id) => id.toHexString());
};

const body = (placeIds: string[], extra: Record<string, unknown> = {}) => ({
  clientId: 'ruta-cliente-0001',
  parameters: { date: '2026-12-05', startTime: '10:00', endTime: '16:00' },
  stops: placeIds.map((placeId) => ({ placeId })),
  ...extra,
});

const save = (payload: Record<string, unknown>) =>
  request(app).post('/api/v1/itineraries').set(owner).send(payload);

const list = () => request(app).get('/api/v1/itineraries').set(owner);

describe('título de la ruta', () => {
  it('es opcional: sin título se guarda como null', async () => {
    const ids = await seedTwo();

    const res = await save(body(ids));

    expect(res.status).toBe(201);
    expect(res.body.data.title).toBeNull();
    expect((await list()).body.data.items[0].title).toBeNull();
  });

  it('se guarda recortado y sale en el detalle y en el historial', async () => {
    const ids = await seedTwo();

    const res = await save(body(ids, { title: '  Centro histórico  ' }));
    const detalle = await request(app).get(`/api/v1/itineraries/${res.body.data.id}`).set(owner);

    expect(res.status).toBe(201);
    expect(res.body.data.title).toBe('Centro histórico');
    expect(detalle.body.data.title).toBe('Centro histórico');
    expect((await list()).body.data.items[0].title).toBe('Centro histórico');
  });

  it('al actualizar: omitido conserva el título, un texto lo cambia y null lo borra', async () => {
    const ids = await seedTwo();
    await save(body(ids, { title: 'Primero' }));

    const omitido = await save(body(ids.slice(0, 1)));
    const cambiado = await save(body(ids, { title: 'Segundo' }));
    const borrado = await save(body(ids, { title: null }));

    expect(omitido.body.data.title).toBe('Primero');
    expect(cambiado.body.data.title).toBe('Segundo');
    expect(borrado.body.data.title).toBeNull();
  });

  it('rechaza con 400 un título vacío o de más de 80 caracteres', async () => {
    const ids = await seedTwo();

    const vacio = await save(body(ids, { title: '   ' }));
    const largo = await save(body(ids, { title: 'x'.repeat(81) }));

    expect(vacio.status).toBe(400);
    expect(largo.status).toBe(400);
    expect(await mongoose.connection.db!.collection('itineraries').countDocuments()).toBe(0);
  });
});
