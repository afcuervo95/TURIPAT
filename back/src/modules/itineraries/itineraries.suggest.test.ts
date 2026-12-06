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
import { getTodayInBogota } from './engine/business-date';
import { isoWeekday } from './engine/opening-hours';

const app = createApp();
const DEVICE = '3f1a7c9e-5b2d-4e8a-9c41-0d6f2a7b8e15';

beforeAll(startTestDatabase, 120_000);
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);

const parameters = (interests: string[], overrides: Record<string, unknown> = {}) => ({
  startTime: '10:00',
  endTime: '16:00',
  interests,
  ...overrides,
});

const body = (interests: string[], overrides: Record<string, unknown> = {}) => ({
  parameters: parameters(interests, overrides),
});

const suggest = (payload: Record<string, unknown>) =>
  request(app).post('/api/v1/itineraries/suggest').send(payload);

const setCity = async (id: mongoose.Types.ObjectId, city: string): Promise<void> => {
  await mongoose.connection
    .db!.collection('places')
    .updateOne({ _id: id }, { $set: { 'address.city': city } });
};

describe('POST /itineraries/suggest', () => {
  it('devuelve dos opciones sin autenticación, limita a Pereira sin GPS y permite guardar solo la elegida', async () => {
    const categoryId = await seedCategory();
    const pereiraA = await seedPlace({ name: 'Pereira A', categories: [categoryId] });
    const pereiraB = await seedPlace({
      name: 'Pereira B',
      categories: [categoryId],
      latitude: 2.442,
    });
    const outsidePereira = await seedPlace({ name: 'Fuera de Pereira', categories: [categoryId] });
    const otherCategory = await seedCategory();
    const wrongCategory = await seedPlace({ name: 'Otra categoría', categories: [otherCategory] });
    const unpublished = await seedPlace({
      name: 'No publicado',
      categories: [categoryId],
      status: 'archived',
    });
    await setCity(pereiraA, '  Péreira  ');
    await setCity(pereiraB, 'PEREIRA');
    await setCity(wrongCategory, 'Pereira');
    await setCity(unpublished, 'Pereira');

    // No se envía token ni X-Anonymous-Id: generar sugerencias no requiere actor.
    const res = await suggest(body([categoryId.toHexString()]));

    expect(res.status).toBe(200);
    expect(res.body.data.parameters).toMatchObject({
      date: getTodayInBogota(),
      startTime: '10:00',
      endTime: '16:00',
      interests: [categoryId.toHexString()],
    });
    expect(res.body.data.parameters).not.toHaveProperty('originLocation');
    expect(res.body.data.options).toHaveLength(2);

    const [optionA, optionB] = res.body.data.options as Array<{
      key: string;
      stops: Array<{ placeId: string; distanceM: number; travelMinutes: number }>;
      totals: { stops: number; distanceM: number; durationMinutes: number; travelMinutes: number };
      quietPlacesCount: number;
    }>;
    expect([optionA!.key, optionB!.key]).toEqual(['A', 'B']);
    const allowed = new Set([pereiraA.toHexString(), pereiraB.toHexString()]);
    const allStops = [...optionA!.stops, ...optionB!.stops];
    expect(allStops.every((stop) => allowed.has(stop.placeId))).toBe(true);
    expect(allStops.map((stop) => stop.placeId)).not.toContain(outsidePereira.toHexString());
    expect(allStops.map((stop) => stop.placeId)).not.toContain(wrongCategory.toHexString());
    expect(allStops.map((stop) => stop.placeId)).not.toContain(unpublished.toHexString());
    expect(optionA!.stops[0]).toMatchObject({ distanceM: 0, travelMinutes: 0 });
    expect(optionB!.stops[0]).toMatchObject({ distanceM: 0, travelMinutes: 0 });
    expect(optionA!.totals.stops).toBe(optionA!.stops.length);
    expect(optionB!.totals.stops).toBe(optionB!.stops.length);
    expect(new Set(optionA!.stops.map((stop) => stop.placeId)).size).toBe(optionA!.stops.length);
    expect(new Set(optionB!.stops.map((stop) => stop.placeId)).size).toBe(optionB!.stops.length);
    expect(optionA!.quietPlacesCount).toBe(optionA!.stops.length);
    expect(optionB!.quietPlacesCount).toBe(optionB!.stops.length);
    expect(
      optionA!.stops.some(
        (stop) => !optionB!.stops.some((other) => other.placeId === stop.placeId),
      ) ||
        optionB!.stops.some(
          (stop) => !optionA!.stops.some((other) => other.placeId === stop.placeId),
        ),
    ).toBe(true);
    expect(await mongoose.connection.db!.collection('itineraries').countDocuments()).toBe(0);

    const selected = await request(app)
      .post('/api/v1/itineraries')
      .set('X-Anonymous-Id', DEVICE)
      .send({
        clientId: 'suggestion-picked-route-01',
        parameters: res.body.data.parameters,
        stops: optionA!.stops.map((stop) => ({ placeId: stop.placeId })),
      });

    expect(selected.status).toBe(201);
    expect(selected.body.data.stops).toHaveLength(optionA!.stops.length);
    expect(await mongoose.connection.db!.collection('itineraries').countDocuments()).toBe(1);
  });

  it('con GPS usa el punto recibido como origen y lo devuelve entre los parámetros efectivos', async () => {
    const categoryId = await seedCategory();
    const near = await seedPlace({
      name: 'Cercano',
      categories: [categoryId],
      latitude: 4.8143,
      longitude: -75.6946,
      averageVisitMinutes: 60,
    });
    await mongoose.connection
      .db!.collection('places')
      .updateOne({ _id: near }, { $set: { 'address.city': 'Pereira' } });
    const farther = await seedPlace({
      name: 'Lejano',
      categories: [categoryId],
      latitude: 4.8183,
      longitude: -75.6946,
      averageVisitMinutes: 60,
    });
    await mongoose.connection
      .db!.collection('places')
      .updateOne({ _id: farther }, { $set: { 'address.city': 'Dosquebradas' } });

    const originLocation = { latitude: 4.8143, longitude: -75.6946 };
    const res = await suggest(
      body([categoryId.toHexString()], {
        endTime: '11:10',
        originLocation,
      }),
    );

    expect(res.status).toBe(200);
    expect(res.body.data.parameters.originLocation).toEqual(originLocation);
    expect(res.body.data.options[0].stops[0]).toMatchObject({
      placeId: near.toHexString(),
      distanceM: 0,
      travelMinutes: 0,
      arrivalTime: '10:00',
    });
    expect(res.body.data.options[1].stops[0].placeId).toBe(farther.toHexString());
    expect(res.body.data.options[1].stops[0].distanceM).toBeGreaterThan(0);
    expect(res.body.data.options[1].stops[0].travelMinutes).toBeGreaterThan(0);
  });

  it('excluye lugares cerrados por excepción y visitas que no caben completas en un tramo', async () => {
    const categoryId = await seedCategory();
    const date = getTodayInBogota();
    const invalidHours = Array.from({ length: 7 }, (_, index) => ({
      weekday: index + 1,
      slots:
        index + 1 === isoWeekday(date)
          ? [{ opensAt: '10:00', closesAt: '10:30' }]
          : [{ opensAt: '08:00', closesAt: '20:00' }],
    }));
    const tooShort = await seedPlace({
      name: 'Horario insuficiente',
      categories: [categoryId],
      averageVisitMinutes: 60,
      openingHours: invalidHours,
    });
    const closedException = await seedPlace({
      name: 'Cerrado por excepción',
      categories: [categoryId],
      exceptions: [{ date, closed: true }],
    });
    const validA = await seedPlace({ name: 'Abierto A', categories: [categoryId] });
    const validB = await seedPlace({ name: 'Abierto B', categories: [categoryId] });

    for (const id of [tooShort, closedException, validA, validB]) {
      await setCity(id, 'Pereira');
    }

    const res = await suggest(body([categoryId.toHexString()], { endTime: '12:00' }));

    expect(res.status).toBe(200);
    const placeIds = (
      res.body.data.options as Array<{ stops: Array<{ placeId: string }> }>
    ).flatMap((option) => option.stops.map((stop) => stop.placeId));
    expect(placeIds).not.toContain(tooShort.toHexString());
    expect(placeIds).not.toContain(closedException.toHexString());
    expect(placeIds).toContain(validA.toHexString());
    expect(placeIds).toContain(validB.toHexString());
  });

  it('devuelve 400 si el request es inválido o una categoría no está activa', async () => {
    const categoryId = await seedCategory();
    const invalidTime = await suggest(body([categoryId.toHexString()], { endTime: '10:00' }));
    const tooLong = await suggest(
      body([categoryId.toHexString()], { startTime: '06:00', endTime: '19:00' }),
    );
    const emptyInterests = await suggest(body([]));
    const malformedInterest = await suggest(body(['not-an-object-id']));
    const duplicateInterests = await suggest(
      body(['abcdefabcdefabcdefabcdef', 'ABCDEFABCDEFABCDEFABCDEF']),
    );
    const invalidLocation = await suggest(
      body([categoryId.toHexString()], {
        originLocation: { latitude: 91, longitude: -75 },
      }),
    );
    const extraLocationField = await suggest(
      body([categoryId.toHexString()], {
        originLocation: { latitude: 4.8, longitude: -75.7, altitude: 300 },
      }),
    );
    const extraField = await suggest(body([categoryId.toHexString()], { date: '2026-11-18' }));

    const inactive = await seedCategory({ active: false });
    const inactiveCategory = await suggest(body([inactive.toHexString()]));

    expect(invalidTime.status).toBe(400);
    expect(tooLong.status).toBe(400);
    expect(emptyInterests.status).toBe(400);
    expect(malformedInterest.status).toBe(400);
    expect(duplicateInterests.status).toBe(400);
    expect(invalidLocation.status).toBe(400);
    expect(extraLocationField.status).toBe(400);
    expect(extraField.status).toBe(400);
    expect(inactiveCategory.status).toBe(400);
    expect(inactiveCategory.body.error.code).toBe('BAD_REQUEST');
  });

  it('responde con el 422 constante si no puede formar dos rutas distintas y no escribe sugerencias', async () => {
    const categoryId = await seedCategory();
    const onlyPlace = await seedPlace({ categories: [categoryId] });
    await setCity(onlyPlace, 'Pereira');

    const res = await suggest(body([categoryId.toHexString()]));

    expect(res.status).toBe(422);
    expect(res.body).toMatchObject({
      success: false,
      error: {
        code: 'ROUTES_NOT_GENERATED',
        message: 'No se pudieron generar las dos rutas solicitadas.',
      },
    });
    expect(await mongoose.connection.db!.collection('itineraries').countDocuments()).toBe(0);
  });
});
