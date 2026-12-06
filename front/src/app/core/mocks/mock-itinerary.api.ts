import { Service, inject } from '@angular/core';
import { Observable, map, switchMap, throwError, timer } from 'rxjs';
import { ApiError, Page } from '../models/api.model';
import {
  ItineraryDetail,
  ItinerarySummary,
  ReplacementSuggestions,
  RouteOption,
  RoutePlanRequest,
  RouteSuggestions,
  SaveItineraryRequest,
  StopDirections,
} from '../models/itinerary.model';
import { ItineraryApi } from '../services/itinerary.api';
import { StorageService } from '../services/storage';
import { MOCK_DELAY_MS } from './mock-auth.api';
import {
  MOCK_PLACES,
  MOCK_ROUTES,
  baseRoute,
  distanceMeters,
  mockPlace,
  scheduleRoute,
} from './mock-itinerary.data';

const toSummary = (route: ItineraryDetail): ItinerarySummary => ({
  id: route.id,
  clientId: route.clientId,
  title: route.title,
  date: route.parameters.date,
  startTime: route.parameters.startTime,
  endTime: route.parameters.endTime,
  stops: route.totals.stops,
  durationMinutes: route.totals.durationMinutes,
  distanceM: route.totals.distanceM,
  savedAt: route.savedAt,
});

/** Rutas de prueba del historial: solo existen con `environment.useMocks`. */
export const MOCK_ITINERARIES: readonly ItinerarySummary[] = MOCK_ROUTES.map(toSummary);

/** Rutas de prueba guardadas en `localStorage`: así las ediciones sobreviven a la recarga. */
const ROUTES_KEY = 'turipat.mock.routes';

/**
 * Sustituto de `ItineraryApi` para trabajar el front sin back. Responde con la misma forma que
 * `/api/v1/itineraries` y los mismos errores (`ApiError`). Solo para desarrollo.
 */
@Service({ autoProvided: false })
export class MockItineraryApi implements Pick<
  ItineraryApi,
  | 'list'
  | 'suggest'
  | 'save'
  | 'remove'
  | 'detail'
  | 'reorder'
  | 'optimize'
  | 'removeStop'
  | 'replacements'
  | 'replace'
  | 'directions'
> {
  private readonly storage = inject(StorageService);
  private readonly delay = inject(MOCK_DELAY_MS);

  list(page = 1, limit = 20): Observable<Page<ItinerarySummary>> {
    return this.respond(() => {
      const all = this.routes().map(toSummary);
      const items = all.slice((page - 1) * limit, page * limit);
      return {
        items,
        pagination: { page, limit, total: all.length, totalPages: Math.ceil(all.length / limit) },
      };
    });
  }

  remove(id: string): Observable<void> {
    if (!this.find(id)) return this.notFound();
    this.persist(this.routes().filter((route) => route.id !== id));
    return this.respond(() => undefined);
  }

  /**
   * Dos rutas con los lugares de prueba de los intereses pedidos: A en el orden del catálogo y B
   * en orden inverso y sin el primero. 422 si no alcanza para dos rutas distintas, como el back.
   */
  suggest(parameters: RoutePlanRequest): Observable<RouteSuggestions> {
    const wanted = new Set(parameters.interests);
    const places = MOCK_PLACES.filter((place) =>
      place.categories.some((category) => wanted.has(category.id)),
    ).map((place) => place.placeId);
    if (places.length < 2) {
      return this.fail(
        422,
        'ROUTES_NOT_GENERATED',
        'No se pudieron generar las dos rutas solicitadas.',
      );
    }
    const date = new Date().toISOString().slice(0, 10);
    const route = baseRoute('suggestion', null, date, parameters.startTime, parameters.endTime, '');
    const optionOf = (key: 'A' | 'B', placeIds: string[]): RouteOption => {
      const { stops, totals } = scheduleRoute(route, placeIds);
      return {
        key,
        label: key === 'A' ? 'Ruta cercana' : 'Ruta menos concurrida',
        summary:
          key === 'A'
            ? 'Prioriza el menor recorrido estimado y respeta tu horario.'
            : 'Prioriza lugares con menor popularidad; el recorrido puede ser más largo.',
        quietPlacesCount: key === 'B' ? 1 : 0,
        totals,
        stops,
      };
    };
    return this.respond(() => ({
      parameters: { date, ...parameters },
      options: [optionOf('A', places), optionOf('B', [...places].reverse().slice(0, -1))],
    }));
  }

  /** Guarda (o actualiza por `clientId`) la ruta elegida. */
  save(body: SaveItineraryRequest): Observable<ItineraryDetail> {
    const routes = this.routes();
    const existing = routes.find((route) => route.clientId === body.clientId);
    const id = existing?.id ?? `mock-itinerary-${Date.now()}`;
    const saved = scheduleRoute(
      {
        ...baseRoute(
          id,
          body.title ?? null,
          body.parameters.date,
          body.parameters.startTime,
          body.parameters.endTime,
          new Date().toISOString(),
        ),
        clientId: body.clientId,
      },
      body.stops.map((stop) => stop.placeId),
    );
    this.persist([saved, ...routes.filter((route) => route.id !== id)]);
    return this.respond(() => saved);
  }

  detail(id: string): Observable<ItineraryDetail> {
    const route = this.find(id);
    return route ? this.respond(() => route) : this.notFound();
  }

  reorder(id: string, placeIds: readonly string[]): Observable<ItineraryDetail> {
    const route = this.find(id);
    if (!route) return this.notFound();
    const current = route.stops.map((stop) => stop.placeId);
    const samePlaces =
      placeIds.length === current.length && placeIds.every((placeId) => current.includes(placeId));
    if (!samePlaces) {
      return this.fail(400, 'VALIDATION_ERROR', 'placeIds debe contener exactamente las paradas');
    }
    return this.update(route, placeIds, false);
  }

  /** Vecino más cercano desde la primera parada: suficiente para probar la pantalla. */
  optimize(id: string): Observable<ItineraryDetail> {
    const route = this.find(id);
    if (!route) return this.notFound();
    const pending = [...route.stops];
    const ordered = pending.splice(0, 1);
    while (pending.length > 0) {
      const last = ordered[ordered.length - 1]!;
      pending.sort(
        (a, b) =>
          distanceMeters(last.location, a.location) - distanceMeters(last.location, b.location),
      );
      ordered.push(pending.shift()!);
    }
    return this.update(
      route,
      ordered.map((stop) => stop.placeId),
      true,
    );
  }

  removeStop(id: string, placeId: string): Observable<ItineraryDetail> {
    const route = this.find(id);
    if (!route) return this.notFound();
    if (!route.stops.some((stop) => stop.placeId === placeId)) {
      return this.notFound('La ruta no tiene esa parada');
    }
    const remaining = route.stops.filter((stop) => stop.placeId !== placeId);
    return this.update(
      route,
      remaining.map((stop) => stop.placeId),
      false,
    );
  }

  replacements(id: string, placeId: string): Observable<ReplacementSuggestions> {
    const route = this.find(id);
    const stop = route?.stops.find((candidate) => candidate.placeId === placeId);
    if (!route || !stop) return this.notFound('La ruta no tiene esa parada');
    const inRoute = new Set(route.stops.map((candidate) => candidate.placeId));
    const candidates = MOCK_PLACES.filter((candidate) => !inRoute.has(candidate.placeId))
      .map((candidate) => ({
        placeId: candidate.placeId,
        name: candidate.name,
        location: candidate.location,
        categoryIds: candidate.categories.map((category) => category.id),
        categories: candidate.categories,
        averageVisitMinutes: candidate.averageVisitMinutes,
        distanceM: Math.round(distanceMeters(stop.location, candidate.location)),
      }))
      .sort((a, b) => a.distanceM - b.distanceM)
      .slice(0, 3);
    return this.respond(() =>
      candidates.length > 0
        ? { candidates }
        : { candidates: [], message: 'No hay un lugar parecido, cercano y abierto en tu horario.' },
    );
  }

  replace(id: string, placeId: string, newPlaceId: string): Observable<ItineraryDetail> {
    const route = this.find(id);
    if (!route) return this.notFound();
    if (!mockPlace(newPlaceId)) return this.fail(409, 'CONFLICT', 'No se puede reemplazar');
    const placeIds = route.stops.map((stop) =>
      stop.placeId === placeId ? newPlaceId : stop.placeId,
    );
    return this.update(route, placeIds, false);
  }

  directions(id: string, placeId: string): Observable<StopDirections> {
    const route = this.find(id);
    const index = route?.stops.findIndex((stop) => stop.placeId === placeId) ?? -1;
    const stop = route?.stops[index];
    if (!route || !stop) return this.notFound('La ruta no tiene esa parada');
    const coordinates = `${stop.location.latitude},${stop.location.longitude}`;
    return this.respond(() => ({
      placeId,
      name: stop.name,
      destination: stop.location,
      previous: index > 0 ? route.stops[index - 1]!.location : route.parameters.originLocation,
      links: {
        googleMaps: `https://www.google.com/maps/dir/?api=1&destination=${coordinates}&travelmode=walking`,
        waze: `https://waze.com/ul?ll=${coordinates}&navigate=yes`,
        appleMaps: `https://maps.apple.com/?daddr=${coordinates}&dirflg=w`,
      },
    }));
  }

  private update(
    route: ItineraryDetail,
    placeIds: readonly string[],
    optimized: boolean,
  ): Observable<ItineraryDetail> {
    const updated = scheduleRoute(
      {
        ...route,
        optimizedByTsp: optimized,
        optimizedAt: optimized ? new Date().toISOString() : null,
      },
      placeIds,
    );
    this.persist(
      this.routes().map((candidate) => (candidate.id === route.id ? updated : candidate)),
    );
    return this.respond(() => updated);
  }

  private routes(): ItineraryDetail[] {
    return this.storage.getJson<ItineraryDetail[]>(ROUTES_KEY) ?? [...MOCK_ROUTES];
  }

  private persist(routes: ItineraryDetail[]): void {
    this.storage.setJson(ROUTES_KEY, routes);
  }

  private find(id: string): ItineraryDetail | undefined {
    return this.routes().find((route) => route.id === id);
  }

  private respond<T>(value: () => T): Observable<T> {
    return timer(this.delay).pipe(map(value));
  }

  private notFound(message = 'Ruta no encontrada'): Observable<never> {
    return this.fail(404, 'NOT_FOUND', message);
  }

  private fail(status: number, code: string, message: string): Observable<never> {
    const error: ApiError = { status, code, message, fieldErrors: {} };
    return timer(this.delay).pipe(switchMap(() => throwError(() => error)));
  }
}
