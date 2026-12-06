import {
  CategoryRef,
  ItineraryDetail,
  ItineraryStopDetail,
  LatLng,
} from '../models/itinerary.model';

/**
 * Datos de prueba de las rutas (solo con `environment.useMocks`). Lugares del centro de Pereira
 * con coordenadas aproximadas; los negocios son ficticios. Los tiempos se recalculan con la misma
 * regla del back (4,5 km/h a pie, traslados redondeados hacia arriba).
 */

export const MOCK_CATEGORY = {
  plazas: { id: 'cat-plazas', name: 'Plazas y parques' },
  museos: { id: 'cat-museos', name: 'Museos y cultura' },
  iglesias: { id: 'cat-iglesias', name: 'Iglesias y templos' },
  cafes: { id: 'cat-cafes', name: 'Cafés de origen' },
  artesanias: { id: 'cat-artesanias', name: 'Artesanías' },
} satisfies Record<string, CategoryRef>;

export interface MockPlace {
  readonly placeId: string;
  readonly name: string;
  readonly location: LatLng;
  readonly categories: readonly CategoryRef[];
  readonly averageVisitMinutes: number;
}

const place = (
  placeId: string,
  name: string,
  latitude: number,
  longitude: number,
  categories: CategoryRef[],
  averageVisitMinutes: number,
): MockPlace => ({
  placeId,
  name,
  location: { latitude, longitude },
  categories,
  averageVisitMinutes,
});

export const MOCK_PLACES: readonly MockPlace[] = [
  place('mock-place-bolivar', 'Plaza de Bolívar', 4.81375, -75.69545, [MOCK_CATEGORY.plazas], 20),
  place(
    'mock-place-catedral',
    'Catedral de Nuestra Señora de la Pobreza',
    4.81357,
    -75.69644,
    [MOCK_CATEGORY.iglesias],
    30,
  ),
  place(
    'mock-place-lucy',
    'Centro Cultural Lucy Tejada',
    4.81215,
    -75.69157,
    [MOCK_CATEGORY.museos],
    40,
  ),
  place(
    'mock-place-cafe',
    'Café Tostado La Loma (demo)',
    4.813,
    -75.6948,
    [MOCK_CATEGORY.cafes],
    30,
  ),
  place(
    'mock-place-lago',
    'Parque del Lago Uribe Uribe',
    4.8111,
    -75.693,
    [MOCK_CATEGORY.plazas],
    25,
  ),
  place(
    'mock-place-taller',
    'Taller Artesanal Guadua Viva (demo)',
    4.8105,
    -75.6962,
    [MOCK_CATEGORY.artesanias],
    40,
  ),
  place('mock-place-olaya', 'Parque Olaya Herrera', 4.8166, -75.7019, [MOCK_CATEGORY.plazas], 30),
  place(
    'mock-place-biblioteca',
    'Biblioteca Pública Ramón Correa Mejía',
    4.8118,
    -75.6917,
    [MOCK_CATEGORY.museos],
    30,
  ),
];

export const mockPlace = (placeId: string): MockPlace | undefined =>
  MOCK_PLACES.find((candidate) => candidate.placeId === placeId);

const METERS_PER_MINUTE = (4.5 * 1000) / 60;

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

/** Distancia en metros (Haversine), igual que el motor del back. */
export const distanceMeters = (a: LatLng, b: LatLng): number => {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLng = toRadians(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.latitude)) * Math.cos(toRadians(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
};

const toClock = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

const fromClock = (time: string): number => {
  const [hours = 0, minutes = 0] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

/** Recalcula horarios, tramos y totales respetando el orden de `placeIds` (como `recalculateStops`). */
export const scheduleRoute = (
  route: Omit<ItineraryDetail, 'stops' | 'totals'>,
  placeIds: readonly string[],
): ItineraryDetail => {
  let clock = fromClock(route.parameters.startTime);
  let previous: LatLng | null = route.parameters.originLocation;
  let distanceTotal = 0;
  let travelTotal = 0;
  let visitTotal = 0;

  const stops = placeIds.flatMap((placeId, index): ItineraryStopDetail[] => {
    const found = mockPlace(placeId);
    if (!found) return [];
    const distanceM = previous ? Math.round(distanceMeters(previous, found.location)) : 0;
    const travelMinutes = Math.ceil(distanceM / METERS_PER_MINUTE);
    clock += travelMinutes;
    const arrivalTime = toClock(clock);
    clock += found.averageVisitMinutes;
    previous = found.location;
    distanceTotal += distanceM;
    travelTotal += travelMinutes;
    visitTotal += found.averageVisitMinutes;
    return [
      {
        sortOrder: index + 1,
        placeId,
        name: found.name,
        location: found.location,
        categoryIds: found.categories.map((category) => category.id),
        categories: found.categories,
        arrivalTime,
        durationMinutes: found.averageVisitMinutes,
        travelMinutes,
        distanceM,
      },
    ];
  });

  return {
    ...route,
    stops,
    totals: {
      stops: stops.length,
      distanceM: distanceTotal,
      durationMinutes: travelTotal + visitTotal,
      travelMinutes: travelTotal,
    },
  };
};

export const baseRoute = (
  id: string,
  title: string | null,
  date: string,
  startTime: string,
  endTime: string,
  savedAt: string,
): Omit<ItineraryDetail, 'stops' | 'totals'> => ({
  id,
  clientId: `${id}-client`,
  title,
  status: 'saved',
  parameters: {
    date,
    startTime,
    endTime,
    durationMinutes: fromClock(endTime) - fromClock(startTime),
    interests: [],
    originLocation: null,
  },
  optimizedByTsp: false,
  optimizedAt: null,
  savedAt,
});

/** Rutas guardadas de prueba (el orden de las paradas está a propósito sin optimizar). */
export const MOCK_ROUTES: readonly ItineraryDetail[] = [
  scheduleRoute(
    baseRoute(
      'mock-itinerary-1',
      'Centro histórico',
      '2026-12-05',
      '10:00',
      '16:00',
      '2026-11-15T15:30:00.000Z',
    ),
    [
      'mock-place-lucy',
      'mock-place-bolivar',
      'mock-place-lago',
      'mock-place-catedral',
      'mock-place-cafe',
    ],
  ),
  scheduleRoute(
    baseRoute('mock-itinerary-2', null, '2026-11-28', '14:00', '18:30', '2026-11-10T19:05:00.000Z'),
    ['mock-place-olaya', 'mock-place-taller', 'mock-place-biblioteca'],
  ),
];
