import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { API_URL } from '@core/config/api.config';
import { ApiResponse } from '@core/models/api.model';
import { Observable, map } from 'rxjs';
import { MerchantDashboard } from '../models/dashboard.model';

/**
 * HTTP puro del Resumen del comercio (`GET /api/v1/merchant/dashboard`). Sin estado. Requiere sesión
 * de comercio: el token lo añade `authInterceptor`.
 */
@Service()
export class DashboardApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_URL)}/merchant/dashboard`;

  /** Cifras, visitas por día y «Primeros pasos» de los últimos 7 días del local de la sesión. */
  get(): Observable<MerchantDashboard> {
    return this.http.get<ApiResponse<MerchantDashboard>>(this.base).pipe(map(({ data }) => data));
  }
}
