import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_URL } from '../config/api.config';
import { ApiResponse, Page } from '../models/api.model';
import {
  ItineraryDetail,
  ItinerarySummary,
  ReplacementSuggestions,
  RoutePlanRequest,
  RouteSuggestions,
  SaveItineraryRequest,
  StopDirections,
} from '../models/itinerary.model';

const unwrap = <T>(response: ApiResponse<T>): T => response.data;

/**
 * HTTP puro de las rutas del turista (`/api/v1/itineraries`). Sin estado. Funciona con o sin
 * sesión: `authInterceptor` pone el token y `anonymousIdInterceptor` el id del dispositivo.
 *
 * Es el único cliente de `/itineraries` del front (historial, mapa y edición de la ruta) y tiene
 * su versión simulada en `core/mocks/mock-itinerary.api.ts` (`environment.useMocks`).
 */
@Service()
export class ItineraryApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_URL)}/itineraries`;

  /** Historial (T12): rutas guardadas, las más recientes primero. */
  list(page = 1, limit = 20): Observable<Page<ItinerarySummary>> {
    return this.http
      .get<ApiResponse<Page<ItinerarySummary>>>(this.base, { params: { page, limit } })
      .pipe(map(unwrap));
  }

  /** Elimina una ruta del historial. El back responde 204 sin cuerpo. */
  remove(id: string): Observable<void> {
    return this.http.delete<void>(this.url(id));
  }

  /** Dos rutas sugeridas (T04). No guarda nada; 422 si no se pueden armar las dos. */
  suggest(parameters: RoutePlanRequest): Observable<RouteSuggestions> {
    return this.http
      .post<ApiResponse<RouteSuggestions>>(`${this.base}/suggest`, { parameters })
      .pipe(map(unwrap));
  }

  /** Guarda la ruta elegida (RF-01/03). Con el mismo `clientId` la actualiza, no la duplica. */
  save(body: SaveItineraryRequest): Observable<ItineraryDetail> {
    return this.http.post<ApiResponse<ItineraryDetail>>(this.base, body).pipe(map(unwrap));
  }

  /** Ruta completa para montarla en el mapa (T05). */
  detail(id: string): Observable<ItineraryDetail> {
    return this.http.get<ApiResponse<ItineraryDetail>>(this.url(id)).pipe(map(unwrap));
  }

  /** Guarda el orden manual (RF-07). Nunca re-optimiza; devuelve horarios y totales nuevos. */
  reorder(id: string, placeIds: readonly string[]): Observable<ItineraryDetail> {
    return this.http
      .put<ApiResponse<ItineraryDetail>>(`${this.url(id)}/stops/order`, { placeIds })
      .pipe(map(unwrap));
  }

  /** «Optimizar ruta» (RF-08): orden más corto que respeta horarios. 409 si no hay ninguno. */
  optimize(id: string): Observable<ItineraryDetail> {
    return this.http
      .post<ApiResponse<ItineraryDetail>>(`${this.url(id)}/optimize`, {})
      .pipe(map(unwrap));
  }

  /** Quita una parada (RF-09) y devuelve la ruta recalculada. */
  removeStop(id: string, placeId: string): Observable<ItineraryDetail> {
    return this.http
      .delete<ApiResponse<ItineraryDetail>>(this.stopUrl(id, placeId))
      .pipe(map(unwrap));
  }

  /** Lugares parecidos para reemplazar una parada **que sigue en la ruta** (RF-10). */
  replacements(id: string, placeId: string): Observable<ReplacementSuggestions> {
    return this.http
      .get<ApiResponse<ReplacementSuggestions>>(`${this.stopUrl(id, placeId)}/replacements`)
      .pipe(map(unwrap));
  }

  /** Sustituye la parada por `newPlaceId` en la misma posición y devuelve la ruta recalculada. */
  replace(id: string, placeId: string, newPlaceId: string): Observable<ItineraryDetail> {
    return this.http
      .post<ApiResponse<ItineraryDetail>>(`${this.stopUrl(id, placeId)}/replace`, { newPlaceId })
      .pipe(map(unwrap));
  }

  /** «Cómo llegar» (RF-11): coordenadas exactas y enlaces de Google Maps, Waze y Apple Maps. */
  directions(id: string, placeId: string): Observable<StopDirections> {
    return this.http
      .get<ApiResponse<StopDirections>>(`${this.stopUrl(id, placeId)}/directions`)
      .pipe(map(unwrap));
  }

  private url(id: string): string {
    return `${this.base}/${encodeURIComponent(id)}`;
  }

  private stopUrl(id: string, placeId: string): string {
    return `${this.url(id)}/stops/${encodeURIComponent(placeId)}`;
  }
}
