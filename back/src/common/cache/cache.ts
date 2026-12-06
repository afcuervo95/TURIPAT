import { logger } from '../utils/logger';
import { getRedisClient } from '../../config/redis';

/** Subconjunto de Redis usado por la caché y fácil de sustituir en las pruebas. */
export interface CacheRedisClient {
  readonly isReady: boolean;
  get(key: string): Promise<string | null>;
  set(key: string, value: string, options: { EX: number }): Promise<unknown>;
  del(key: string): Promise<number>;
}

export interface CacheLogger {
  warn(message: string, ...meta: unknown[]): void;
}

export interface CacheStore {
  getJson<T>(key: string): Promise<T | null>;
  setJson<T>(key: string, value: T, ttlSeconds: number): Promise<boolean>;
  deleteKey(key: string): Promise<boolean>;
}

/**
 * Construye operaciones JSON best-effort. Si Redis no está listo o falla, una lectura
 * se convierte en cache miss y una escritura/invalidez no interrumpe el flujo de Mongo.
 */
export const createCacheStore = (
  getClient: () => CacheRedisClient | null,
  cacheLogger: CacheLogger = logger,
): CacheStore => ({
  getJson: async <T>(key: string): Promise<T | null> => {
    const client = getClient();
    if (!client?.isReady) {
      return null;
    }

    let serialized: string | null;
    try {
      serialized = await client.get(key);
    } catch (error) {
      cacheLogger.warn('Falló una lectura de la caché Redis; se tratará como cache miss', error);
      return null;
    }

    if (serialized === null) {
      return null;
    }

    try {
      return JSON.parse(serialized) as T;
    } catch (error) {
      cacheLogger.warn('La entrada de caché Redis no contiene JSON válido; se eliminará', error);
      try {
        await client.del(key);
      } catch (deleteError) {
        cacheLogger.warn('No se pudo eliminar una entrada de caché Redis inválida', deleteError);
      }
      return null;
    }
  },

  setJson: async <T>(key: string, value: T, ttlSeconds: number): Promise<boolean> => {
    if (!Number.isSafeInteger(ttlSeconds) || ttlSeconds <= 0) {
      throw new RangeError('ttlSeconds debe ser un entero positivo');
    }

    const client = getClient();
    if (!client?.isReady) {
      return false;
    }

    try {
      const serialized = JSON.stringify(value);
      if (serialized === undefined) {
        cacheLogger.warn('Se omitió una escritura de caché Redis cuyo valor no es serializable');
        return false;
      }

      await client.set(key, serialized, { EX: ttlSeconds });
      return true;
    } catch (error) {
      cacheLogger.warn('Falló una escritura de la caché Redis; se continuará sin caché', error);
      return false;
    }
  },

  deleteKey: async (key: string): Promise<boolean> => {
    const client = getClient();
    if (!client?.isReady) {
      return false;
    }

    try {
      await client.del(key);
      return true;
    } catch (error) {
      cacheLogger.warn('Falló una invalidación de la caché Redis', error);
      return false;
    }
  },
});

export const cacheStore = createCacheStore(getRedisClient);

export const getCacheJson = cacheStore.getJson;
export const setCacheJson = cacheStore.setJson;
export const deleteCacheKey = cacheStore.deleteKey;
