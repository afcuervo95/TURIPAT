import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../../app';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../../../common/test/test-database';

const app = createApp();
const BASE = '/api/v1/auth';
const PASSWORD = 'ClaveSegura123';
const EMAIL = 'turista@turipat.co';

beforeAll(startTestDatabase, 120_000);
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);

const db = () => mongoose.connection.db!;
const accountsCount = () => db().collection('accounts').countDocuments();

const touristBody = (overrides: Record<string, unknown> = {}) => ({
  name: 'Turista de prueba',
  email: EMAIL,
  password: PASSWORD,
  ...overrides,
});

const register = (body: Record<string, unknown> = touristBody()) =>
  request(app).post(`${BASE}/tourists`).send(body);

const login = (body: Record<string, unknown> = { email: EMAIL, password: PASSWORD }) =>
  request(app).post(`${BASE}/login`).send(body);

describe('POST /auth/tourists', () => {
  it('crea el turista activo sin devolver ni guardar la contraseña en claro', async () => {
    const res = await register(touristBody({ email: 'Turista@Turipat.CO' }));

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      email: EMAIL,
      name: 'Turista de prueba',
      role: 'tourist',
      status: 'active',
      emailVerified: false,
      merchantProfile: null,
    });
    expect(res.body.data).not.toHaveProperty('passwordHash');
    expect(JSON.stringify(res.body)).not.toContain(PASSWORD);

    const stored = await db().collection('accounts').findOne({ email: EMAIL });
    expect(stored).toMatchObject({ role: 'tourist', status: 'active', merchantProfile: null });
    expect(stored!.passwordHash).toEqual(expect.any(String));
    expect(stored!.passwordHash).not.toBe(PASSWORD);
  });

  it('rechaza el correo repetido sin crear una segunda cuenta', async () => {
    await register();
    const res = await register(touristBody({ name: 'Otro nombre' }));

    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({
      code: 'CONFLICT',
      message: 'Ya existe una cuenta con ese correo',
    });
    expect(await accountsCount()).toBe(1);
  });

  it('rechaza una contraseña débil sin crear la cuenta', async () => {
    const res = await register(touristBody({ password: '12345678' }));

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.password).toContain(
      'La contraseña necesita al menos una letra',
    );
    expect(await accountsCount()).toBe(0);
  });

  it('no permite elegir el rol al registrarse', async () => {
    const res = await register(touristBody({ role: 'admin' }));

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await db().collection('accounts').countDocuments({ role: 'admin' })).toBe(0);
    expect(await accountsCount()).toBe(0);
  });

  it('deja al turista recién registrado iniciar sesión', async () => {
    await register();
    const res = await login();

    expect(res.status).toBe(200);
    expect(res.body.data.account).toMatchObject({
      email: EMAIL,
      role: 'tourist',
      status: 'active',
    });
    expect(res.body.data.accessToken).toEqual(expect.any(String));
  });
});
