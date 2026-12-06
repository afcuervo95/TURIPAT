import { MOCK_ROUTES } from '@core/mocks/mock-itinerary.data';
import { ItineraryDetail } from '@core/models/itinerary.model';
import { toStops, toSuggestion, toSummary } from './itinerary-view';

describe('itinerary-view (back → vista)', () => {
  const route = MOCK_ROUTES[0] as ItineraryDetail;

  it('ordena las paradas por sortOrder y lleva coordenadas, categoría y tramos', () => {
    const shuffled: ItineraryDetail = { ...route, stops: [...route.stops].reverse() };

    const stops = toStops(shuffled, route.stops[1]!.placeId);

    expect(stops.map((s) => s.id)).toEqual(route.stops.map((s) => s.placeId));
    expect(stops[0]).toMatchObject({
      lat: route.stops[0]!.location.latitude,
      lng: route.stops[0]!.location.longitude,
      category: route.stops[0]!.categories![0]!.name,
      arrivalTime: '10:00',
    });
    expect(stops.filter((s) => s.selected).map((s) => s.id)).toEqual([route.stops[1]!.placeId]);
  });

  it('el resumen usa los totales del back y el título o la fecha', () => {
    expect(toSummary(route)).toMatchObject({
      title: 'Centro histórico',
      totalMinutes: route.totals.durationMinutes,
      totalMeters: route.totals.distanceM,
      stopCount: 5,
      pendingCount: 1,
    });
    expect(toSummary({ ...route, title: null }).title).toBe('Ruta del 5 de diciembre');
  });

  it('una sugerencia sin categorías no rompe la hoja', () => {
    expect(
      toSuggestion({
        placeId: 'p9',
        name: 'Lugar',
        location: { latitude: 4.81, longitude: -75.69 },
        categoryIds: ['c1'],
        averageVisitMinutes: 20,
        distanceM: 300,
      }),
    ).toEqual({
      id: 'p9',
      name: 'Lugar',
      category: '',
      distanceMeters: 300,
      visitMinutes: 20,
      openInWindow: true,
    });
  });
});
