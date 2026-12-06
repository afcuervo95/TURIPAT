import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../../app';
import {
  bearerFor,
  seedTestActors,
  TEST_ACTOR_IDS,
} from '../../../common/test/auth-helpers';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../../../common/test/test-database';

const app = createApp();
const ME = '/api/v1/auth/me';

beforeAll(startTestDatabase, 120_000);
afterAll(stopTestDatabase);
beforeEach(async () => {
  await clearTestDatabase();
  await seedTestActors();
});

const db = () => mongoose.connection.db!;

const me = (token?: string) => {
  const req = request(app).get(ME);
  return token ? req.set('Authorization', token) : req;
};

describe('GET /auth/me', () => {
  it('devuelve el perfil del turista dueño del token sin el hash de la contraseña', async () => {
    const res = await me(bearerFor('tourist'));

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      id: TEST_ACTOR_IDS.tourist.toHexString(),
      email: 'turista@turipat.co',
      name: 'Turista de prueba',
      role: 'tourist',
      status: 'active',
    });
    expect(res.body.data).not.toHaveProperty('passwordHash');
  });

  it('responde 401 sin token', async () => {
    const res = await me();

    expect(res.status).toBe(401);
    expect(res.body.error).toMatchObject({
      code: 'UNAUTHORIZED',
      message: 'No autenticado',
    });
  });

  it('responde 403 si la cuenta fue suspendida después de emitir el token', async () => {
    const token = bearerFor('tourist');
    await db()
      .collection('accounts')
      .updateOne({ _id: TEST_ACTOR_IDS.tourist }, { $set: { status: 'suspended' } });

    const res = await me(token);

    expect(res.status).toBe(403);
    expect(res.body.error).toMatchObject({
      code: 'FORBIDDEN',
      message: 'La cuenta está suspendida',
    });
  });
});
