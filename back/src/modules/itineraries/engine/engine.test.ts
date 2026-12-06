import { mongo } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { fromMinutes, toMinutes } from '../../../common/schemas/time-geo';
import type { GeoPoint } from '../../places/places.model';
import { haversineMeters } from './geo';
import { recalculateStops, type StopToSchedule } from './schedule';

const point = (lng: number, lat: number): GeoPoint => ({ type: 'Point', coordinates: [lng, lat] });

const stop = (name: string, location: GeoPoint, durationMinutes = 30): StopToSchedule => ({
  placeId: new mongo.ObjectId(),
  name,
  location,
  durationMinutes,
});

describe('haversineMeters', () => {
  it('un grado de latitud mide ~111,2 km', () => {
    const meters = haversineMeters(point(-76.6, 2), point(-76.6, 3));

    expect(meters).toBeGreaterThan(111_000);
    expect(meters).toBeLessThan(111_400);
  });

  it('es 0 para el mismo punto y simétrica', () => {
    const a = point(-76.6063, 2.4419);
    const b = point(-76.59, 2.45);

    expect(haversineMeters(a, a)).toBe(0);
    expect(haversineMeters(a, b)).toBeCloseTo(haversineMeters(b, a), 6);
  });
});

describe('time helpers', () => {
  it('convierte HH:mm a minutos y de vuelta, limitando a 23:59', () => {
    expect(toMinutes('10:30')).toBe(630);
    expect(fromMinutes(630)).toBe('10:30');
    expect(fromMinutes(2000)).toBe('23:59');
  });
});

describe('recalculateStops', () => {
  const a = point(-76.6063, 2.4419);
  const b = point(-76.6063, 2.4487); // ~750 m al norte de a
  const c = point(-76.6063, 2.4555); // ~750 m al norte de b

  it('conserva el orden recibido y numera sortOrder desde 1', () => {
    const input = [stop('C', c), stop('A', a), stop('B', b)];

    const { stops } = recalculateStops(input, { startTime: '10:00' });

    expect(stops.map((s) => s.name)).toEqual(['C', 'A', 'B']);
    expect(stops.map((s) => s.sortOrder)).toEqual([1, 2, 3]);
  });

  it('la primera parada sin origen no cuenta traslado y llega a la hora de inicio', () => {
    const { stops } = recalculateStops([stop('A', a), stop('B', b)], { startTime: '10:00' });

    expect(stops[0]).toMatchObject({ distanceM: 0, travelMinutes: 0, arrivalTime: '10:00' });
  });

  it('encadena llegada = salida anterior + traslado y suma los totales', () => {
    const { stops, totals } = recalculateStops([stop('A', a, 30), stop('B', b, 20), stop('C', c, 10)], {
      startTime: '10:00',
    });

    const [first, second, third] = stops;
    expect(second?.travelMinutes).toBeGreaterThan(0);
    expect(toMinutes(second!.arrivalTime!)).toBe(
      toMinutes(first!.arrivalTime!) + 30 + second!.travelMinutes!,
    );
    expect(toMinutes(third!.arrivalTime!)).toBe(
      toMinutes(second!.arrivalTime!) + 20 + third!.travelMinutes!,
    );
    expect(totals.stops).toBe(3);
    expect(totals.distanceM).toBe(stops.reduce((sum, s) => sum + (s.distanceM ?? 0), 0));
    expect(totals.durationMinutes).toBe(60 + totals.travelMinutes!);
  });

  it('con origen cuenta el traslado hasta la primera parada', () => {
    const { stops } = recalculateStops([stop('B', b)], {
      startTime: '09:00',
      originLocation: a,
    });

    expect(stops[0]?.distanceM).toBeGreaterThan(700);
    expect(stops[0]?.travelMinutes).toBeGreaterThan(0);
    expect(stops[0]?.arrivalTime).not.toBe('09:00');
  });

  it('el orden distinto da distancias distintas (recalcula, no reordena)', () => {
    const forward = recalculateStops([stop('A', a), stop('B', b), stop('C', c)], { startTime: '10:00' });
    const zigzag = recalculateStops([stop('A', a), stop('C', c), stop('B', b)], { startTime: '10:00' });

    expect(zigzag.totals.distanceM).toBeGreaterThan(forward.totals.distanceM);
  });

  it('una ruta vacía da totales en cero', () => {
    const { stops, totals } = recalculateStops([], { startTime: '10:00' });

    expect(stops).toEqual([]);
    expect(totals).toMatchObject({ stops: 0, distanceM: 0, durationMinutes: 0 });
  });
});
