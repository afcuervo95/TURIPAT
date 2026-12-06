import { mongo } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { generateItineraryOptions } from './suggest';

type Candidate = Parameters<typeof generateItineraryOptions>[0][number];

const candidate = (
  name: string,
  latitude: number,
  popularity: number,
  averageVisitMinutes: number,
): Candidate => ({
  _id: new mongo.ObjectId(),
  name,
  location: { type: 'Point', coordinates: [-75.6946, latitude] },
  categories: [new mongo.ObjectId()],
  openingHours: Array.from({ length: 7 }, (_, index) => ({
    weekday: index + 1,
    slots: [{ opensAt: '08:00', closesAt: '20:00' }],
  })),
  exceptions: [],
  averageVisitMinutes,
  metrics: { averageRating: 0, totalRatings: 0, totalCheckins: 0, popularity },
});

describe('generateItineraryOptions', () => {
  it('prioriza cercanía en A, popularidad baja en B y produce conjuntos distintos', () => {
    const near = candidate('Cercano', 4.8143, 0.8, 60);
    const quiet = candidate('Tranquilo', 4.8183, 0, 60);
    const options = generateItineraryOptions([quiet, near], {
      date: '2026-12-05',
      startTime: '10:00',
      endTime: '11:10',
      originLocation: { latitude: 4.8143, longitude: -75.6946 },
    });

    expect(options).not.toBeNull();
    expect(options?.[0].stops.map((stop) => stop.placeId)).toEqual([near._id.toHexString()]);
    expect(options?.[1].stops.map((stop) => stop.placeId)).toEqual([quiet._id.toHexString()]);
    expect(options?.[0].quietPlacesCount).toBe(0);
    expect(options?.[1].quietPlacesCount).toBe(1);
    expect(options?.[1].stops[0]?.distanceM).toBeGreaterThan(0);
  });

  it('es determinista aunque los candidatos lleguen en otro orden', () => {
    const first = candidate('A', 4.8143, 0.2, 30);
    const second = candidate('B', 4.8153, 0.3, 30);
    const parameters = {
      date: '2026-12-05',
      startTime: '10:00',
      endTime: '16:00',
    };

    const forward = generateItineraryOptions([first, second], parameters);
    const reversed = generateItineraryOptions([second, first], parameters);

    expect(forward?.map((option) => option.stops.map((stop) => stop.placeId))).toEqual(
      reversed?.map((option) => option.stops.map((stop) => stop.placeId)),
    );
  });

  it('no genera opciones si no se puede formar una segunda ruta distinta', () => {
    const only = candidate('Único', 4.8143, 0, 30);

    expect(
      generateItineraryOptions([only], {
        date: '2026-12-05',
        startTime: '10:00',
        endTime: '16:00',
      }),
    ).toBeNull();
  });

  it('limita cada opción a diez paradas aunque haya más candidatos factibles', () => {
    const candidates = Array.from({ length: 11 }, (_, index) =>
      candidate(`Lugar ${index}`, 4.8143, 0, 30),
    );
    const options = generateItineraryOptions(candidates, {
      date: '2026-12-05',
      startTime: '08:00',
      endTime: '20:00',
    });

    expect(options?.map((option) => option.stops.length)).toEqual([10, 10]);
  });
});
