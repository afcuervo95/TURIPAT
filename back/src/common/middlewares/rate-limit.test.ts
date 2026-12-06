import express from 'express';
import type { Request, Response } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import {
  createRateLimiter,
  QR_SCAN_LIMIT,
  QR_SCAN_WINDOW_SECONDS,
  type RateLimitRedisClient,
} from './rate-limit';
import { errorHandler } from './error-handler';

/**
 * Cliente Redis en memoria que imita el guion del limitador: cuenta por clave y
 * registra cuándo se arma la ventana (solo en el primer incremento).
 */
const buildClient = (isReady = true) => {
  const counts = new Map<string, number>();
  const windows: { key: string; seconds: string }[] = [];
  const evalFn = vi.fn(
    async (_script: string, options: { keys: string[]; arguments: string[] }) => {
      const [key = ''] = options.keys;
      const [seconds = ''] = options.arguments;
      const count = (counts.get(key) ?? 0) + 1;
      counts.set(key, count);
      if (count === 1) {
        windows.push({ key, seconds });
      }
      return count;
    },
  );
  const client: RateLimitRedisClient = { isReady, eval: evalFn };
  return { client, counts, windows, evalFn };
};

const buildApp = (
  client: RateLimitRedisClient,
  options: Parameters<typeof createRateLimiter>[1] = {},
) => {
  const app = express();
  app.use(createRateLimiter(() => client, options));
  app.get('/limited', (_req, res) => res.status(200).json({ ok: true }));
  app.use(errorHandler);
  return app;
};

describe('limitador de escaneos de QR', () => {
  it('expone el tope y la ventana por defecto (60 peticiones / 60 s)', () => {
    expect(QR_SCAN_LIMIT).toBe(60);
    expect(QR_SCAN_WINDOW_SECONDS).toBe(60);
  });

  it('deja pasar las peticiones hasta el límite incluido', async () => {
    const { client } = buildClient();
    const app = buildApp(client, { limit: 3 });

    for (let i = 0; i < 3; i += 1) {
      const res = await request(app).get('/limited');
      expect(res.status).toBe(200);
    }
  });

  it('rechaza con 429 al superar el límite', async () => {
    const { client } = buildClient();
    const app = buildApp(client, { limit: 3 });

    await request(app).get('/limited');
    await request(app).get('/limited');
    await request(app).get('/limited');
    const res = await request(app).get('/limited');

    expect(res.status).toBe(429);
    expect(res.body).toMatchObject({ success: false, error: { code: 'TOO_MANY_REQUESTS' } });
  });

  it('no renueva la ventana en cada petición: se arma solo en el primer incremento', async () => {
    const { client, windows } = buildClient();
    const app = buildApp(client, { limit: 5 });

    for (let i = 0; i < 5; i += 1) {
      const res = await request(app).get('/limited');
      expect(res.status).toBe(200);
    }

    expect(windows).toHaveLength(1);
    expect(windows[0]).toMatchObject({ seconds: '60' });
  });

  it('deja pasar (fail-open) si Redis no está listo', async () => {
    const { client, evalFn } = buildClient(false);
    const app = buildApp(client);

    const res = await request(app).get('/limited');

    expect(res.status).toBe(200);
    expect(evalFn).not.toHaveBeenCalled();
  });

  it('deja pasar (fail-open) si Redis lanza un error y registra una sola vez', async () => {
    const warnings = vi.fn();
    const client: RateLimitRedisClient = {
      isReady: true,
      eval: async () => {
        throw new Error('connection lost');
      },
    };
    const app = buildApp(client, { rateLimitLogger: { warn: warnings } });

    const first = await request(app).get('/limited');
    const second = await request(app).get('/limited');

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(warnings).toHaveBeenCalledTimes(1);
  });

  it('deja pasar (fail-open) si no hay IP identificable', async () => {
    const { client, evalFn } = buildClient();
    const middleware = createRateLimiter(() => client, { limit: 1 });
    const next = vi.fn();

    await middleware(
      { ip: undefined, socket: {} } as unknown as Request,
      {} as Response,
      next,
    );

    expect(next).toHaveBeenCalledWith();
    expect(evalFn).not.toHaveBeenCalled();
  });

  it('aplica el tope real: la petición 61 es la que recibe 429', async () => {
    const { client } = buildClient();
    const app = buildApp(client);

    for (let i = 1; i <= QR_SCAN_LIMIT; i += 1) {
      const res = await request(app).get('/limited');
      expect(res.status, `petición ${i}`).toBe(200);
    }

    const rechazada = await request(app).get('/limited');
    expect(rechazada.status).toBe(429);
  });
});
