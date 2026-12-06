import express from 'express';
import jwt from 'jsonwebtoken';
import { mongo } from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { env } from '../../config/env';
import { exampleRouter } from '../../modules/example/example.routes';
import type { AccountRole, AuthenticatedUser } from '../types/auth';
import { signAccessToken, verifyAccessToken } from '../utils/token';
import { authenticate } from './authenticate';
import { authorize } from './authorize';
import { errorHandler } from './error-handler';
import { seedTestActors, TEST_ACTOR_IDS } from '../test/auth-helpers';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../test/test-database';

/**
 * Pruebas de HTTP real de `authenticate`, montado sobre el router didáctico `example`.
 * Aquí solo se comprueba que el middleware identifica o corta; el CRUD de `example`
 * ya se prueba en su propio archivo.
 */
const buildUser = (role: AccountRole = 'tourist'): AuthenticatedUser => ({
  // El id tiene que existir en la base: `authenticate` valida la cuenta en cada request.
  accountId: TEST_ACTOR_IDS[role] ?? new mongo.ObjectId(),
  role,
  sessionId: new mongo.ObjectId(),
});


beforeAll(startTestDatabase, 120_000);
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);
beforeEach(seedTestActors);

const buildApp = (...roles: AccountRole[]) => {
  const app = express();
  app.use(express.json());
  app.use(authenticate);
  app.use(authorize(...roles));
  app.use(exampleRouter);
  app.use(errorHandler);
  return app;
};

const expect401 = async (authorization: string) => {
  const res = await request(buildApp()).get('/examples').set('Authorization', authorization);
  expect(res.status).toBe(401);
  expect(res.body).toMatchObject({ success: false, error: { code: 'UNAUTHORIZED' } });
};

describe('authenticate', () => {
  it('responde 401 sin cabecera Authorization', async () => {
    const res = await request(buildApp()).get('/examples');

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({ success: false, error: { code: 'UNAUTHORIZED' } });
  });

  it('responde 401 con un esquema que no sea Bearer', async () => {
    await expect401(`Basic ${Buffer.from('user:pass').toString('base64')}`);
  });

  it('responde 401 con un token que no es un JWT', async () => {
    await expect401('Bearer esto-no-es-un-token');
  });

  it('responde 401 con un token firmado con otro secreto', async () => {
    const forged = jwt.sign({ sub: 'x' }, 'otro-secreto-que-no-es-el-nuestro-aa');
    await expect401(`Bearer ${forged}`);
  });

  it('responde 401 con un token vencido', async () => {
    const user = buildUser();
    const expired = jwt.sign(
      { role: user.role, sid: user.sessionId.toHexString() },
      env.JWT_SECRET,
      { subject: user.accountId.toHexString(), expiresIn: '-1m' },
    );
    await expect401(`Bearer ${expired}`);
  });

  it('responde 401 con cabecera con el token vacío o sobrante', async () => {
    await expect401('Bearer');
    await expect401('Bearer  ');
    await expect401(`Bearer ${signAccessToken(buildUser())} extra`);
  });

  it('responde 401 si el payload no trae la sesión', async () => {
    const broken = jwt.sign({ role: 'tourist' }, env.JWT_SECRET, {
      subject: new mongo.ObjectId().toHexString(),
    });
    await expect401(`Bearer ${broken}`);
  });

  it('responde 401 si el rol del token no existe', async () => {
    const forgedRole = jwt.sign(
      { role: 'root', sid: new mongo.ObjectId().toHexString() },
      env.JWT_SECRET,
      { subject: new mongo.ObjectId().toHexString() },
    );
    await expect401(`Bearer ${forgedRole}`);
  });

  it('deja pasar con un token válido y rellena req.user', async () => {
    const user = buildUser('admin');
    const res = await request(buildApp('admin'))
      .get('/examples')
      .set('Authorization', `Bearer ${signAccessToken(user)}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('responde 403 si el rol del token no está permitido', async () => {
    const user = buildUser('tourist');
    const res = await request(buildApp('admin'))
      .get('/examples')
      .set('Authorization', `Bearer ${signAccessToken(user)}`);

    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({ success: false, error: { code: 'FORBIDDEN' } });
  });
});

describe('token', () => {
  it('emite y verifica un token conservando cuenta, rol y sesión', () => {
    const user = buildUser('merchant');
    const decoded = verifyAccessToken(signAccessToken(user));

    expect(decoded.accountId.equals(user.accountId)).toBe(true);
    expect(decoded.sessionId.equals(user.sessionId)).toBe(true);
    expect(decoded.role).toBe('merchant');
  });

  it('no mete datos personales en el payload', () => {
    const payload = jwt.decode(signAccessToken(buildUser())) as Record<string, unknown>;

    expect(Object.keys(payload).sort()).toEqual(['exp', 'iat', 'role', 'sid', 'sub']);
  });
});
