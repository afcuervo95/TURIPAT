import { HttpClient, HttpParams } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_URL } from '../config/api.config';
import { ApiResponse, Page } from '../models/api.model';
import { PlaceDetail, PlaceListItem, PlaceType, PlacesQuery } from '../models/place.model';

/** Lugar tal como lo manda el back (`_id` de Mongo). */
interface PlaceDto {
  _id: string;
  type: PlaceType;
  name: string;
  distanceM?: number;
}

/** Ficha de un lugar tal como la manda el back (`_id` de Mongo). */
type PlaceDetailDto = Omit<PlaceDetail, 'id'> & { _id: string };

/**
 * HTTP puro de los lugares (`/api/v1/places`). Sin estado. Es público: no necesita sesión ni
 * `X-Anonymous-Id`. La ubicación es opcional: sin `near` el back responde igual, sin distancias.
 */
@Service()
export class PlacesApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_URL)}/places`;

  /** Lugares publicados (T01); con `near` vienen ordenados por cercanía y con `distanceM`. */
  list(query: PlacesQuery = {}): Observable<Page<PlaceListItem>> {
    return this.http.get<ApiResponse<Page<PlaceDto>>>(this.base, { params: toParams(query) }).pipe(
      map(({ data }) => ({
        ...data,
        items: data.items.map(({ _id, ...place }) => ({ id: _id, ...place })),
      })),
    );
  }

  /** Ficha pública de un lugar (T07, mockup 10); sin sesión, igual que la lista. */
  detail(id: string): Observable<PlaceDetail> {
    return this.http.get<ApiResponse<PlaceDetailDto>>(`${this.base}/${id}`).pipe(
      map(({ data }) => {
        const { _id, ...place } = data;
        return { id: _id, ...place };
      }),
    );
  }
}

/** `near` va como `lng,lat` (en ese orden, lo exige el back); `radiusM` solo viaja con `near`. */
function toParams({ near, radiusM, page, limit }: PlacesQuery): HttpParams {
  let params = new HttpParams();
  if (near) {
    params = params.set('near', `${near.longitude},${near.latitude}`);
    if (radiusM !== undefined) params = params.set('radiusM', radiusM);
  }
  if (page !== undefined) params = params.set('page', page);
  if (limit !== undefined) params = params.set('limit', limit);
  return params;
}
