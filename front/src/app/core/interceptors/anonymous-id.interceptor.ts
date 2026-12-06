import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { API_URL } from '../config/api.config';
import { AnonymousIdService } from '../services/anonymous-id';
import { AuthStore } from '../services/auth.store';

/** Recursos del back que aceptan turistas sin cuenta (cabecera `X-Anonymous-Id`). */
const ANONYMOUS_PATHS = ['/itineraries'];

/**
 * Identifica al dispositivo ante el back cuando el turista no ha iniciado sesión (RF-01). Con sesión
 * no se envía: el back ya identifica a la persona por el token.
 */
export const anonymousIdInterceptor: HttpInterceptorFn = (req, next) => {
  const apiUrl = inject(API_URL);
  const applies = ANONYMOUS_PATHS.some((path) => req.url.startsWith(`${apiUrl}${path}`));
  if (!applies || inject(AuthStore).accessToken()) return next(req);

  const anonymousId = inject(AnonymousIdService).get();
  return next(req.clone({ setHeaders: { 'X-Anonymous-Id': anonymousId } }));
};
