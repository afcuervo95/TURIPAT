import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../models/api.model';
import { MOCK_DELAY_MS } from './mock-auth.api';
import { MOCK_ITINERARIES, MockItineraryApi } from './mock-itinerary.api';

describe('MockItineraryApi', () => {
  let api: MockItineraryApi;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [MockItineraryApi, { provide: MOCK_DELAY_MS, useValue: 0 }],
    });
    api = TestBed.inject(MockItineraryApi);
  });

  it('lista las rutas de prueba con la misma forma que el back', async () => {
    const page = await firstValueFrom(api.list());

    expect(page.items).toEqual(MOCK_ITINERARIES);
    expect(page.pagination).toEqual({
      page: 1,
      limit: 20,
      total: MOCK_ITINERARIES.length,
      totalPages: 1,
    });
  });

  it('eliminar quita la ruta y se recuerda al volver a listar', async () => {
    const [first] = MOCK_ITINERARIES;

    await firstValueFrom(api.remove(first!.id));
    const page = await firstValueFrom(TestBed.inject(MockItineraryApi).list());

    expect(page.items.map((item) => item.id)).not.toContain(first!.id);
    expect(page.pagination.total).toBe(MOCK_ITINERARIES.length - 1);
  });

  it('eliminar una ruta que no existe responde 404 como el back', async () => {
    const error = (await firstValueFrom(api.remove('no-existe')).catch(
      (e: ApiError) => e,
    )) as ApiError;

    expect(error).toMatchObject({ status: 404, code: 'NOT_FOUND' });
  });

  it('la ruta completa trae paradas con coordenadas, categorías y totales coherentes', async () => {
    const detail = await firstValueFrom(api.detail('mock-itinerary-1'));

    expect(detail.stops[0]).toMatchObject({ sortOrder: 1, distanceM: 0, arrivalTime: '10:00' });
    expect(detail.stops[0]!.categories?.[0]?.name).toBeTruthy();
    expect(detail.totals.distanceM).toBe(detail.stops.reduce((sum, s) => sum + s.distanceM, 0));
    expect(detail.totals.durationMinutes).toBe(
      detail.stops.reduce((sum, s) => sum + s.durationMinutes + s.travelMinutes, 0),
    );
  });

  it('optimizar acorta la ruta, la marca y reordenar a mano la desmarca', async () => {
    const before = await firstValueFrom(api.detail('mock-itinerary-1'));

    const optimized = await firstValueFrom(api.optimize('mock-itinerary-1'));
    const manual = await firstValueFrom(
      api.reorder(
        'mock-itinerary-1',
        [...optimized.stops].reverse().map((s) => s.placeId),
      ),
    );

    expect(optimized.totals.distanceM).toBeLessThan(before.totals.distanceM);
    expect(optimized.optimizedByTsp).toBe(true);
    expect(manual.optimizedByTsp).toBe(false);
  });

  it('sugiere reemplazos fuera de la ruta y reemplazar conserva la posición', async () => {
    const route = await firstValueFrom(api.detail('mock-itinerary-2'));
    const target = route.stops[1]!.placeId;

    const { candidates } = await firstValueFrom(api.replacements(route.id, target));
    const replaced = await firstValueFrom(api.replace(route.id, target, candidates[0]!.placeId));

    expect(candidates.some((c) => route.stops.some((s) => s.placeId === c.placeId))).toBe(false);
    expect(replaced.stops[1]!.placeId).toBe(candidates[0]!.placeId);
    expect(replaced.stops).toHaveLength(route.stops.length);
  });

  it('sugiere dos rutas distintas y guardar la elegida la agrega al historial', async () => {
    const suggestions = await firstValueFrom(
      api.suggest({
        startTime: '09:00',
        endTime: '15:00',
        interests: ['cat-plazas', 'cat-museos'],
      }),
    );
    const [a, b] = suggestions.options;
    const saved = await firstValueFrom(
      api.save({
        clientId: 'nuevo-cliente-01',
        title: a.label,
        parameters: { date: suggestions.parameters.date, startTime: '09:00', endTime: '15:00' },
        stops: a.stops.map((stop) => ({ placeId: stop.placeId })),
      }),
    );
    const page = await firstValueFrom(api.list());

    expect(a.stops.map((s) => s.placeId)).not.toEqual(b.stops.map((s) => s.placeId));
    expect(saved.stops).toHaveLength(a.stops.length);
    expect(page.items[0]).toMatchObject({ id: saved.id, title: 'Ruta cercana' });
  });

  it('sin lugares suficientes para los intereses responde 422 como el back', async () => {
    const error = (await firstValueFrom(
      api.suggest({ startTime: '09:00', endTime: '15:00', interests: ['cat-inexistente'] }),
    ).catch((e: ApiError) => e)) as ApiError;

    expect(error).toMatchObject({ status: 422, code: 'ROUTES_NOT_GENERATED' });
  });

  it('«Cómo llegar» arma el enlace de Google Maps con las coordenadas exactas', async () => {
    const route = await firstValueFrom(api.detail('mock-itinerary-1'));
    const stop = route.stops[1]!;

    const directions = await firstValueFrom(api.directions(route.id, stop.placeId));

    expect(directions.links.googleMaps).toBe(
      `https://www.google.com/maps/dir/?api=1&destination=${stop.location.latitude},${stop.location.longitude}&travelmode=walking`,
    );
    expect(directions.previous).toEqual(route.stops[0]!.location);
  });
});
