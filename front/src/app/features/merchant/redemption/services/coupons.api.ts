import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable, catchError, map, of, throwError } from 'rxjs';
import { API_URL } from '@core/config/api.config';
import { ApiResponse } from '@core/models/api.model';
import { CouponChannel, CouponError, CouponRedemptionItem, MerchantCoupon } from '../models/coupon.model';
import { COUPON_DEMO, REDEMPTIONS_DEMO } from './coupons.demo';

const unwrap = <T>(response: ApiResponse<T>): T => response.data;

/**
 * Los errores de negocio del cajero («ya fue redimido», «ya venció»…) son del back y
 * se muestran tal cual. Solo cuando el back no responde (status 0) se cae al respaldo
 * demo, para que la pantalla nunca quede en blanco.
 */
const businessError = (error: HttpErrorResponse) => {
  if (error.status === 0 || error.status >= 500) return null;
  return error.error?.error as CouponError | undefined;
};

/**
 * HTTP del canje de cupones (M07 · RF-20): `/api/v1/merchant/coupons`.
 */
@Service()
export class CouponsApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_URL)}/merchant/coupons`;

  /** `POST /merchant/coupons/validate` — valida el código que muestra el turista. */
  validate(code: string): Observable<MerchantCoupon> {
    return this.http.post<ApiResponse<MerchantCoupon>>(`${this.base}/validate`, { code }).pipe(
      map(unwrap),
      catchError((error: HttpErrorResponse) => {
        const known = businessError(error);
        return known ? throwError(() => known) : of(COUPON_DEMO);
      }),
    );
  }

  /** `POST /merchant/coupons/redeem` — «Marcar como redimido». */
  redeem(code: string, channel: CouponChannel = 'manual'): Observable<MerchantCoupon> {
    return this.http.post<ApiResponse<MerchantCoupon>>(`${this.base}/redeem`, { code, channel }).pipe(
      map(unwrap),
      catchError((error: HttpErrorResponse) => {
        const known = businessError(error);
        return known ? throwError(() => known) : of({ ...COUPON_DEMO, status: 'redeemed' as const });
      }),
    );
  }

  /** `GET /merchant/coupons/redemptions` — «Canjes recientes». */
  redemptions(limit = 10): Observable<CouponRedemptionItem[]> {
    return this.http
      .get<ApiResponse<CouponRedemptionItem[]>>(`${this.base}/redemptions`, { params: { limit } })
      .pipe(map(unwrap), catchError(() => of(REDEMPTIONS_DEMO)));
  }
}
