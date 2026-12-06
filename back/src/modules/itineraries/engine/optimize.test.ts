import { describe, expect, it } from 'vitest';
import type { GeoPoint, OpeningSlot, Place } from '../../places/places.model';
import { optimizeStopOrder, type OptimizableStop } from './optimize';

const point = (lat: number, lng = -76.6063): GeoPoint => ({
  type: 'Point',
  coordinates: [lng, lat],
});

const hours = (opensAt: string, closesAt: string): Pick<Place, 'openingHours' | 'exceptions'> => ({
  openingHours: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
    weekday,
    slots: [{ opensAt, closesAt } as OpeningSlot],
  })),
});

const stop = (
  lat: number,
  durationMinutes = 20,
  place: Pick<Place, 'openingHours' | 'exceptions'> = hours('08:00', '20:00'),
): OptimizableStop => ({ location: point(lat), durationMinutes, place });

/** 2026-12-05 es sábado; los horarios de prueba abren todos los días. */
const window = { date: '2026-12-05', startTime: '09:00', endTime: '18:00' };

describe('optimizeStopOrder (TSP)', () => {
  it('ordena paradas en línea recta de un extremo al otro', async () => {
    // Orden guardado desordenado: C, A, D, B (sur → norte = A, B, C, D).
    const stops = [stop(2.4555), stop(2.4419), stop(2.4623), stop(2.4487)];

    const order = await optimizeStopOrder(stops, window);

    // Camino abierto sin origen: cualquiera de los dos sentidos recorre lo mismo.
    expect([
      [1, 3, 0, 2],
      [2, 0, 3, 1],
    ]).toContainEqual(order);
  });

  it('con origen empieza por la parada más cercana al origen', async () => {
    const stops = [stop(2.4623), stop(2.4419), stop(2.4555), stop(2.4487)];

    const order = await optimizeStopOrder(stops, { ...window, originLocation: point(2.47) });

    expect(order).toEqual([0, 2, 3, 1]);
  });

  it('respeta el horario: un lugar que abre tarde no queda primero aunque esté más cerca', async () => {
    const opensLate = hours('11:00', '18:00');
    // La más cercana al origen solo abre a las 11:00; la ventana empieza a las 09:00.
    const stops = [stop(2.47, 20, opensLate), stop(2.4419, 60), stop(2.4487, 60)];

    const order = await optimizeStopOrder(stops, { ...window, originLocation: point(2.471) });

    expect(order).not.toBeNull();
    expect(order?.[0]).not.toBe(0);
    expect(order).toContain(0);
  });

  it('devuelve null si ningún orden cumple los horarios', async () => {
    const closed: Pick<Place, 'openingHours' | 'exceptions'> = { openingHours: [] };

    const order = await optimizeStopOrder([stop(2.4419), stop(2.4487, 20, closed)], window);

    expect(order).toBeNull();
  });

  it('devuelve null si las visitas no caben en la ventana', async () => {
    const order = await optimizeStopOrder([stop(2.4419, 300), stop(2.4487, 300)], window);

    expect(order).toBeNull();
  });

  it('ruta vacía o de una parada: nada que reordenar', async () => {
    expect(await optimizeStopOrder([], window)).toEqual([]);
    expect(await optimizeStopOrder([stop(2.4419)], window)).toEqual([0]);
  });

  it('encuentra el óptimo exacto con 10 paradas (el máximo) en poco tiempo', async () => {
    const lats = [2.46, 2.441, 2.455, 2.444, 2.452, 2.447, 2.458, 2.449, 2.443, 2.451];
    const stops = lats.map((lat) => stop(lat, 10));

    const started = Date.now();
    const order = await optimizeStopOrder(stops, window);

    expect(Date.now() - started).toBeLessThan(2000);
    expect(order).toHaveLength(10);
    // En línea recta el óptimo es ir de un extremo al otro, en orden de latitud.
    const visited = (order as number[]).map((index) => lats[index] as number);
    const ascending = [...visited].sort((a, b) => a - b);
    expect([ascending, [...ascending].reverse()]).toContainEqual(visited);
  });
});
