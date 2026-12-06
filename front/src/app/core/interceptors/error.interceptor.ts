import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { ApiError } from '../models/api.model';

const OFFLINE = 'No hay conexión. Revisa tu internet e inténtalo de nuevo.';
const SERVER = 'Tuvimos un problema. Inténtalo de nuevo en unos minutos.';

export const toApiError = (error: HttpErrorResponse): ApiError => {
  const body = error.error?.error as
    { code?: string; message?: string; details?: Record<string, string[]> } | undefined;

  if (error.status === 0) {
    return { status: 0, code: 'OFFLINE', message: OFFLINE, fieldErrors: {} };
  }
  if (error.status >= 500) {
    return {
      status: error.status,
      code: body?.code ?? 'SERVER_ERROR',
      message: SERVER,
      fieldErrors: {},
    };
  }
  return {
    status: error.status,
    code: body?.code ?? 'ERROR',
    message: body?.message ?? 'No pudimos completar la solicitud.',
    fieldErrors: body?.details && typeof body.details === 'object' ? body.details : {},
  };
};

/** Convierte cualquier HttpErrorResponse en un `ApiError` con mensaje en español. */
export const errorInterceptor: HttpInterceptorFn = (req, next) =>
  next(req).pipe(
    catchError((error: unknown) =>
      throwError(() => (error instanceof HttpErrorResponse ? toApiError(error) : error)),
    ),
  );
