import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { API_URL } from '@core/config/api.config';
import { ApiResponse } from '@core/models/api.model';
import { Observable, map } from 'rxjs';
import { MerchantQrPlace } from '../models/qr.model';

/**
 * HTTP puro del código QR del local (M05). Sin estado. Requiere sesión de comercio: el token lo
 * añade `authInterceptor`. El PNG y el PDF llegan como binario, sin el sobre `{ success, data }`.
 */
@Service()
export class QrApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_URL)}/merchant/place`;

  /** El local propio (nombre, ID corto y token del QR). 404 si todavía no lo registró. */
  getPlace(): Observable<MerchantQrPlace> {
    return this.http.get<ApiResponse<MerchantQrPlace>>(this.base).pipe(map(({ data }) => data));
  }

  /** PNG del QR, de 2000 × 2000 px. */
  getPng(): Observable<Blob> {
    return this.http.get(`${this.base}/qr`, { responseType: 'blob' });
  }

  /** Cartel PDF listo para imprimir. Al descargarlo, el back marca el QR como impreso. */
  getPoster(): Observable<Blob> {
    return this.http.get(`${this.base}/qr/poster`, { responseType: 'blob' });
  }
}
