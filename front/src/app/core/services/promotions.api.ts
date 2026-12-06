import { HttpClient, HttpParams } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_URL } from '../config/api.config';
import { ApiResponse } from '../models/api.model';
import { PromotionBrief } from '../models/promotion.model';

/** Promoción tal como la manda el back (`_id` de Mongo). */
type PromotionBriefDto = Omit<PromotionBrief, 'id'> & { _id: string };

/**
 * HTTP puro de las promociones (`/api/v1/promotions`). Sin estado. Es público: no necesita sesión.
 * Solo lista las vigentes de un lugar (T07); el código del cupón no viene en estas respuestas.
 */
@Service()
export class PromotionsApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_URL)}/promotions`;

  /** Promociones activas y vigentes de un lugar (la que vence primero, primera). */
  listByPlace(placeId: string): Observable<PromotionBrief[]> {
    return this.http
      .get<ApiResponse<PromotionBriefDto[]>>(this.base, {
        params: new HttpParams().set('placeId', placeId),
      })
      .pipe(map(({ data }) => data.map(({ _id, ...promotion }) => ({ id: _id, ...promotion }))));
  }
}
