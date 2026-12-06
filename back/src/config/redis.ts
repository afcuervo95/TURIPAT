import { createClient } from 'redis';
import { logger } from '../common/utils/logger';
import { env } from './env';

export type RedisConnectionState = 'disabled' | 'connecting' | 'ready' | 'disconnected';

const redisClient = env.REDIS_URL
  ? createClient({
      url: env.REDIS_URL,
      socket: { connectTimeout: 5_000 },
    })
  : null;

let connectionWarningLogged = false;

if (redisClient) {
  // node-redis requiere un listener de error; sin él, un error de conexión podría
  // convertirse en una excepción no controlada.
  redisClient.on('error', (error: unknown) => {
    if (!connectionWarningLogged) {
      logger.warn('Redis no disponible; la caché seguirá usando el modo degradado', error);
      connectionWarningLogged = true;
    }
  });

  redisClient.on('ready', () => {
    logger.info('Conexión con Redis establecida');
    connectionWarningLogged = false;
  });
}

/** Devuelve el cliente compartido; no inicia conexiones desde la app ni los módulos. */
export const getRedisClient = () => redisClient;

export const getRedisConnectionState = (): RedisConnectionState => {
  if (!redisClient) {
    return 'disabled';
  }
  if (redisClient.isReady) {
    return 'ready';
  }
  return redisClient.isOpen ? 'connecting' : 'disconnected';
};

/**
 * Inicia la conexión en segundo plano para que Redis, al ser caché opcional, no
 * impida que la API arranque ni que sus GET consulten MongoDB.
 */
export const connectRedis = (): void => {
  if (!redisClient || redisClient.isOpen) {
    if (!redisClient) {
      logger.info('REDIS_URL no configurada; caché Redis deshabilitada');
    }
    return;
  }

  void redisClient.connect().catch((error: unknown) => {
    if (!connectionWarningLogged) {
      logger.warn('No se pudo iniciar la conexión con Redis; la API continuará sin caché', error);
      connectionWarningLogged = true;
    }
  });
};

export const disconnectRedis = async (): Promise<void> => {
  if (!redisClient?.isOpen) {
    return;
  }

  await redisClient.close();
  logger.info('Conexión con Redis cerrada');
};
