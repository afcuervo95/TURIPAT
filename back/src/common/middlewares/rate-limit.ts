import type { RequestHandler } from 'express';
import { getRedisClient } from '../../config/redis';
import { qrScanRateLimitKey } from '../cache/keys';
import { AppError } from '../errors/app-error';
import { logger } from '../utils/logger';

/**
 * Subconjunto de Redis usado por el limitador y fácil de sustituir en las pruebas.
 * `eval` ejecuta el guion que cuenta y arma la ventana en un solo paso atómico.
 */
export interface RateLimitRedisClient {
  readonly isReady: boolean;
  eval(script: string, options: { keys: string[]; arguments: string[] }): Promise<unknown>;
}

interface RateLimitLogger {
  warn(message: string, ...meta: unknown[]): void;
}

/** Tope de escaneos por IP y ventana del limitador de `/q/:token` (S5). */
export const QR_SCAN_LIMIT = 60;
export const QR_SCAN_WINDOW_SECONDS = 60;

/**
 * Cuenta y arma la ventana en una sola operación del servidor.
 *
 * Con `INCR` y `EXPIRE` como dos comandos separados, un error de red entre ambos deja
 * el contador sin vencimiento: esa IP quedaría bloqueada para siempre. El guion hace
 * las dos cosas o ninguna, y `EXPIRE` solo corre en el primer incremento para no
 * renovar la ventana en cada petición.
 */
const COUNT_AND_START_WINDOW = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
return count
`;

/**
 * Limitador por IP con contadores en Redis: cuenta y vence la ventana en un guion
 * atómico, para que un error entre contar y vencer no deje el contador sin TTL. Es
 * anti-abuso, no autenticación: sin Redis configurado, sin cliente listo, sin IP o
 * ante cualquier error, deja pasar (fail-open).
 */
export const createRateLimiter = (
  getClient: () => RateLimitRedisClient | null,
  options: {
    limit?: number;
    windowSeconds?: number;
    keyFor?: (identifier: string) => string;
    rateLimitLogger?: RateLimitLogger;
  } = {},
): RequestHandler => {
  const limit = options.limit ?? QR_SCAN_LIMIT;
  const windowSeconds = options.windowSeconds ?? QR_SCAN_WINDOW_SECONDS;
  const keyFor = options.keyFor ?? qrScanRateLimitKey;
  const rateLimitLogger = options.rateLimitLogger ?? logger;
  let failureLogged = false;

  return async (req, _res, next) => {
    const client = getClient();
    if (!client?.isReady) {
      next();
      return;
    }

    const identifier = req.ip ?? req.socket.remoteAddress;
    if (!identifier) {
      next();
      return;
    }

    try {
      const key = keyFor(identifier);
      const count = Number(
        await client.eval(COUNT_AND_START_WINDOW, {
          keys: [key],
          arguments: [String(windowSeconds)],
        }),
      );
      if (!Number.isFinite(count)) {
        // Respuesta inesperada del servidor: no se puede decidir, se deja pasar.
        next();
        return;
      }
      if (count > limit) {
        next(AppError.tooManyRequests());
        return;
      }
      next();
    } catch (error) {
      if (!failureLogged) {
        rateLimitLogger.warn(
          'Falló el limitador Redis de escaneos de QR; se dejará pasar la petición',
          error,
        );
        failureLogged = true;
      }
      next();
    }
  };
};

/** Instancia montada en `GET /q/:token` con el cliente Redis compartido. */
export const qrScanRateLimiter = createRateLimiter(getRedisClient);
