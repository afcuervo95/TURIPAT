import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { API_URL } from '../config/api.config';
import { AuthStore } from '../services/auth.store';

/** Rutas de auth que no llevan token ni disparan renovación. */
const PUBLIC_PATHS = [
  '/auth/login',
  '/auth/refresh',
  '/auth/logout',
  '/auth/merchants',
  '/auth/tourists',
];

/** Agrega el JWT y, ante un 401, renueva la sesión una vez y reintenta la petición. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const apiUrl = inject(API_URL);
  const store = inject(AuthStore);

  const isPublic = PUBLIC_PATHS.some((path) => req.url.startsWith(`${apiUrl}${path}`));
  if (!req.url.startsWith(apiUrl) || isPublic) return next(req);

  const withToken = (token: string | null): HttpRequest<unknown> =>
    token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;

  return next(withToken(store.accessToken())).pipe(
    catchError((error: unknown) => {
      const unauthorized = error instanceof HttpErrorResponse && error.status === 401;
      if (!unauthorized || !store.canRefresh()) return throwError(() => error);

      return store.refresh().pipe(
        catchError((refreshError: unknown) => {
          // Sin poder renovar, la sesión ya no sirve.
          store.expireSession();
          return throwError(() => refreshError);
        }),
        switchMap((token) => next(withToken(token))),
      );
    }),
  );
};
