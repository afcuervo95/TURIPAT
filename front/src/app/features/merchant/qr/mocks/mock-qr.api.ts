import { Service, inject } from '@angular/core';
import { MOCK_DELAY_MS, MOCK_MERCHANT } from '@core/mocks/mock-auth.api';
import { ApiError } from '@core/models/api.model';
import { AuthStore } from '@core/services/auth.store';
import { Observable, of, switchMap, throwError, timer } from 'rxjs';
import { MerchantQrPlace } from '../models/qr.model';
import { QrApi } from '../services/qr.api';

/** Local de prueba del mockup M05: «Taller de cerámica La Ceiba», ID `CER-0042`. */
const LA_CEIBA: MerchantQrPlace = {
  id: 'taller-ceramica-la-ceiba',
  name: 'Taller de cerámica La Ceiba',
  shortCode: 'CER-0042',
  qr: { token: 'mock-qr-token', active: true },
};

/** Mismo error que el back cuando el comercio todavía no registró su local. */
const NO_PLACE: ApiError = {
  status: 404,
  code: 'NOT_FOUND',
  message: 'Todavía no tienes un local registrado',
  fieldErrors: {},
};

/** QR ilustrativo del mockup M05 (21 × 21 módulos). No codifica nada real. */
const QR_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="2000" viewBox="-2 -2 25 25">' +
  '<rect x="-2" y="-2" width="25" height="25" fill="#fff"/>' +
  '<g fill="#19130A"><rect width="7" height="7"/><rect x="14" width="7" height="7"/><rect y="14" width="7" height="7"/></g>' +
  '<g fill="#fff"><rect x="1" y="1" width="5" height="5"/><rect x="15" y="1" width="5" height="5"/><rect x="1" y="15" width="5" height="5"/></g>' +
  '<g fill="#19130A"><rect x="2" y="2" width="3" height="3"/><rect x="16" y="2" width="3" height="3"/><rect x="2" y="16" width="3" height="3"/>' +
  '<rect x="8" y="0" width="2" height="1"/><rect x="11" y="1" width="1" height="2"/><rect x="8" y="3" width="3" height="1"/>' +
  '<rect x="9" y="5" width="1" height="2"/><rect x="12" y="5" width="2" height="1"/><rect x="0" y="8" width="2" height="1"/>' +
  '<rect x="3" y="8" width="3" height="1"/><rect x="7" y="8" width="2" height="2"/><rect x="11" y="8" width="1" height="3"/>' +
  '<rect x="14" y="8" width="3" height="1"/><rect x="18" y="9" width="3" height="1"/><rect x="0" y="11" width="1" height="2"/>' +
  '<rect x="2" y="10" width="3" height="1"/><rect x="6" y="11" width="3" height="2"/><rect x="13" y="11" width="2" height="2"/>' +
  '<rect x="16" y="12" width="2" height="1"/><rect x="19" y="12" width="2" height="1"/><rect x="8" y="14" width="2" height="2"/>' +
  '<rect x="11" y="14" width="1" height="3"/><rect x="13" y="15" width="3" height="1"/><rect x="17" y="14" width="1" height="2"/>' +
  '<rect x="19" y="15" width="2" height="2"/><rect x="8" y="18" width="3" height="1"/><rect x="12" y="18" width="2" height="2"/>' +
  '<rect x="15" y="18" width="1" height="3"/><rect x="17" y="18" width="2" height="1"/><rect x="9" y="20" width="2" height="1"/>' +
  '<rect x="19" y="19" width="2" height="2"/></g></svg>';

/** PDF mínimo (una página A4 en blanco) para que la descarga de prueba abra en cualquier visor. */
const POSTER_PDF =
  '%PDF-1.1\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n' +
  '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n' +
  '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]>>endobj\n' +
  'trailer<</Root 1 0 R>>\n%%EOF';

/**
 * Sustituto de `QrApi` sin back (`environment.useMocks`): misma forma y mismos errores que
 * `GET /merchant/place` y los dos binarios del QR. El comercio de prueba «La Ceiba» ve el local del
 * mockup M05; cualquier otro comercio recibe el 404 de quien aún no registró su local.
 */
@Service({ autoProvided: false })
export class MockQrApi implements Pick<QrApi, 'getPlace' | 'getPng' | 'getPoster'> {
  private readonly auth = inject(AuthStore);
  private readonly delay = inject(MOCK_DELAY_MS);

  getPlace(): Observable<MerchantQrPlace> {
    return this.withPlace(() => LA_CEIBA);
  }

  getPng(): Observable<Blob> {
    return this.withPlace(() => new Blob([QR_SVG], { type: 'image/svg+xml' }));
  }

  getPoster(): Observable<Blob> {
    return this.withPlace(() => new Blob([POSTER_PDF], { type: 'application/pdf' }));
  }

  /** Espera la latencia simulada y responde solo si la cuenta es la del comercio de prueba. */
  private withPlace<T>(build: () => T): Observable<T> {
    return timer(this.delay).pipe(
      switchMap(() =>
        this.auth.account()?.email === MOCK_MERCHANT.email
          ? of(build())
          : throwError(() => NO_PLACE),
      ),
    );
  }
}
