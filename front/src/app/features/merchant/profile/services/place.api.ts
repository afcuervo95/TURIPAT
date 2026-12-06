import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable, catchError, map, of } from 'rxjs';
import { API_URL } from '@core/config/api.config';
import { ApiResponse } from '@core/models/api.model';
import {
  BusinessPlaceDto,
  CategoryDto,
  UpdateBusinessPlaceDto,
} from '../models/place.model';
import { CATEGORIES_DEMO, PLACE_DEMO } from './place.demo';

const unwrap = <T>(response: ApiResponse<T>): T => response.data;

/**
 * HTTP del perfil del negocio (M04 · RF-17): `/api/v1/merchant/place` y el catálogo
 * de categorías. Si el back no responde, responde con datos demo para que la
 * pantalla nunca quede en blanco.
 */
@Service()
export class PlaceApi {
  private readonly http = inject(HttpClient);
  private readonly base = inject(API_URL);

  /** `GET /merchant/place` — el local del comerciante de la sesión. */
  get(): Observable<BusinessPlaceDto> {
    return this.http
      .get<ApiResponse<BusinessPlaceDto>>(`${this.base}/merchant/place`)
      .pipe(map(unwrap), catchError(() => of(PLACE_DEMO)));
  }

  /** `PATCH /merchant/place` — «Guardar cambios». Los errores del back se muestran tal cual. */
  update(patch: UpdateBusinessPlaceDto): Observable<BusinessPlaceDto> {
    return this.http
      .patch<ApiResponse<BusinessPlaceDto>>(`${this.base}/merchant/place`, patch)
      .pipe(map(unwrap));
  }

  /** `POST /merchant/place/photos` (multipart, campo `photo`) — «Agregar» fotografía. */
  addPhoto(file: File): Observable<BusinessPlaceDto> {
    const body = new FormData();
    body.append('photo', file);
    return this.http
      .post<ApiResponse<BusinessPlaceDto>>(`${this.base}/merchant/place/photos`, body)
      .pipe(map(unwrap));
  }

  /** `DELETE /merchant/place/photos` (body `{ url }`) — quitar fotografía. */
  removePhoto(url: string): Observable<BusinessPlaceDto> {
    return this.http
      .request<ApiResponse<BusinessPlaceDto>>('DELETE', `${this.base}/merchant/place/photos`, {
        body: { url },
      })
      .pipe(map(unwrap));
  }

  /** `GET /categories?appliesTo=business` — chips de «Categorías del lugar». */
  categories(): Observable<CategoryDto[]> {
    return this.http
      .get<ApiResponse<CategoryDto[]>>(`${this.base}/categories`, {
        params: { appliesTo: 'business' },
      })
      .pipe(map(unwrap), catchError(() => of(CATEGORIES_DEMO)));
  }
}
