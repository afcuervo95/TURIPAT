import { Service, inject } from '@angular/core';
import { Observable, map, timer } from 'rxjs';
import { distanceInMeters } from '@shared/utils/distance';
import { Page } from '../models/api.model';
import { PlaceDetail, PlaceListItem, PlacesQuery } from '../models/place.model';
import { PlacesApi } from '../services/places.api';
import { MOCK_DELAY_MS } from './mock-auth.api';
import { MOCK_EXPLORE_PLACES, MOCK_TYPICAL_HOURS } from './mock-places.data';

const DEFAULT_LIMIT = 20;
const DEFAULT_RADIUS_M = 5000;

/**
 * Sustituto de `PlacesApi` sin back (`environment.useMocks`): mismo contrato que `GET /places`.
 * Con `near` calcula `distanceM`, filtra por radio y ordena por cercanía; sin él deja el orden
 * de los datos de ejemplo y no devuelve distancias.
 */
@Service({ autoProvided: false })
export class MockPlacesApi implements Pick<PlacesApi, 'list' | 'detail'> {
  private readonly delay = inject(MOCK_DELAY_MS);

  list(query: PlacesQuery = {}): Observable<Page<PlaceListItem>> {
    const { near, radiusM = DEFAULT_RADIUS_M, page = 1, limit = DEFAULT_LIMIT } = query;
    const all: PlaceListItem[] = near
      ? MOCK_EXPLORE_PLACES.map(({ id, type, name, location }) => ({
          id,
          type,
          name,
          distanceM: distanceInMeters(near, location),
        }))
          .filter((place) => place.distanceM <= radiusM)
          .sort((a, b) => a.distanceM - b.distanceM)
      : MOCK_EXPLORE_PLACES.map(({ id, type, name }) => ({ id, type, name }));

    const start = (page - 1) * limit;
    return timer(this.delay).pipe(
      map(() => ({
        items: all.slice(start, start + limit),
        pagination: { page, limit, total: all.length, totalPages: Math.ceil(all.length / limit) },
      })),
    );
  }

  /** Ficha pública de un lugar (T07); si el id no existe, responde el mismo error que el back. */
  detail(id: string): Observable<PlaceDetail> {
    return timer(this.delay).pipe(
      map(() => {
        const place = MOCK_EXPLORE_PLACES.find((item) => item.id === id);
        if (!place) {
          throw new Error('Lugar no encontrado');
        }
        return {
          id: place.id,
          type: place.type,
          name: place.name,
          categories: place.categories,
          address: place.address,
          openingHours: place.openingHours ?? MOCK_TYPICAL_HOURS,
          exceptions: place.exceptions ?? [],
          rating: place.rating,
        };
      }),
    );
  }
}
