import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../../app';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../../../common/test/test-database';
import { hashPassword } from '../password';

const app = createApp();
const BASE = '/api/v1/auth';
const PASSWORD = 'ClaveSegura123';
const EMAIL = 'comercio@turipat.co';
const NIT_NUMBER = '890903938';
const NIT_CHECK_DIGIT = 8;

beforeAll(startTestDatabase, 120_000);
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);

const db = () => mongoose.connection.db!;

const merchantBody = (overrides: Record<string, unknown> = {}) => ({
  legalName: 'Café Tradicional Popayán',
  nit: { number: NIT_NUMBER, checkDigit: NIT_CHECK_DIGIT },
  phone: '+57 300 123 4567',
  contactEmail: 'contacto@cafepopayan.co',
  email: EMAIL,
  password: PASSWORD,
  ...overrides,
});

const register = (body: Record<string, unknown> = merchantBody()) =>
  request(app).post(`${BASE}/merchants`).send(body);

const login = (body: Record<string, unknown> = { email: EMAIL, password: PASSWORD }) =>
  request(app).post(`${BASE}/login`).set('User-Agent', 'vitest-agent').send(body);

const refresh = (refreshToken: string) =>
  request(app).post(`${BASE}/refresh`).send({ refreshToken });

const logout = (refreshToken: string) =>
  request(app).post(`${BASE}/logout`).send({ refreshToken });

const seedMerchant = async (overrides: Record<string, unknown> = {}): Promise<void> => {
  const now = new Date();
  await db().collection('accounts').insertOne({
    email: EMAIL,
    name: 'Café Tradicional Popayán',
    role: 'merchant',
    status: 'pendingVerification',
    emailVerified: false,
    passwordHash: await hashPassword(PASSWORD),
    providers: [{ type: 'local', linkedAt: now }],
    merchantProfile: {
      nit: { number: NIT_NUMBER, checkDigit: NIT_CHECK_DIGIT, verifiedByMod11: true, verifiedAt: now },
      legalName: 'Café Tradicional Popayán',
      phone: '+57 300 123 4567',
      contactEmail: 'contacto@cafepopayan.co',
    },
    lastLoginAt: null,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });
};

const seedTourist = async (): Promise<void> => {
  const now = new Date();
  await db().collection('accounts').insertOne({
    email: EMAIL,
    name: 'Turista de prueba',
    role: 'tourist',
    status: 'active',
    emailVerified: true,
    passwordHash: await hashPassword(PASSWORD),
    providers: [{ type: 'local', linkedAt: now }],
    merchantProfile: null,
    lastLoginAt: null,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
  });
};

describe('POST /auth/merchants', () => {
  it('crea el comercio pendiente de verificar sin devolver la contraseña', async () => {
    const res = await register();

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toMatchObject({
      email: EMAIL,
      role: 'merchant',
      status: 'pendingVerification',
      emailVerified: false,
      merchantProfile: { legalName: 'Café Tradicional Popayán' },
    });
    expect(res.body.data).not.toHaveProperty('passwordHash');
    expect(JSON.stringify(res.body)).not.toContain(PASSWORD);

    const stored = await db().collection('accounts').findOne({ email: EMAIL });
    expect(stored).not.toBeNull();
    expect(stored!.role).toBe('merchant');
    expect(stored!.status).toBe('pendingVerification');
    expect(stored!.passwordHash).not.toBe(PASSWORD);
    expect(stored!.passwordHash as string).toMatch(/^\$2[aby]\$/);
    expect(stored!.merchantProfile.nit).toMatchObject({
      number: NIT_NUMBER,
      checkDigit: NIT_CHECK_DIGIT,
      verifiedByMod11: true,
    });
  });

  it('registra el comercio sin teléfono (opcional) y no guarda el campo', async () => {
    const res = await register(merchantBody({ phone: undefined }));

    expect(res.status).toBe(201);
    expect(res.body.data.merchantProfile).not.toHaveProperty('phone');
    const stored = await db().collection('accounts').findOne({ email: EMAIL });
    expect(stored!.merchantProfile).not.toHaveProperty('phone');
  });

  it('rechaza un teléfono con formato inválido aunque sea opcional', async () => {
    const res = await register(merchantBody({ phone: 'abc' }));

    expect(res.status).toBe(400);
  });

  it('rechaza el registro si el dígito de verificación no corresponde al NIT', async () => {
    const res = await register(merchantBody({ nit: { number: NIT_NUMBER, checkDigit: 3 } }));

    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/dígito de verificación/i);
    await expect(db().collection('accounts').countDocuments()).resolves.toBe(0);
  });

  it('avisa del NIT repetido sin crear una segunda cuenta', async () => {
    await register();

    const res = await register(merchantBody({ email: 'otro@turipat.co' }));

    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/NIT/i);
    await expect(db().collection('accounts').countDocuments()).resolves.toBe(1);
  });

  it('avisa del correo repetido sin crear una segunda cuenta', async () => {
    await register();

    const res = await register(
      merchantBody({ nit: { number: '900373913', checkDigit: 4 } }),
    );

    expect(res.status).toBe(409);
    await expect(db().collection('accounts').countDocuments()).resolves.toBe(1);
  });

  it('exige una contraseña de al menos 8 caracteres con letra y número', async () => {
    const corta = await register(merchantBody({ password: 'Ab1' }));
    const sinNumero = await register(merchantBody({ password: 'SoloLetras' }));

    expect(corta.status).toBe(400);
    expect(sinNumero.status).toBe(400);
    await expect(db().collection('accounts').countDocuments()).resolves.toBe(0);
  });
});

describe('POST /auth/login', () => {
  it('devuelve el par de tokens y guarda una sola sesión con el hash del refresh', async () => {
    await register();

    const res = await login();

    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(res.body.data.refreshToken).toEqual(expect.any(String));
    expect(res.body.data.account).not.toHaveProperty('passwordHash');

    const sessions = await db().collection('sessions').find().toArray();
    expect(sessions).toHaveLength(1);
    expect(sessions[0]!.tokenHash as string).toMatch(/^[a-f0-9]{64}$/);
    expect(sessions[0]!.tokenHash).not.toBe(res.body.data.refreshToken);
    expect(sessions[0]!.familyId as string).toMatch(/^[a-f0-9]{32}$/);
    expect(sessions[0]!.revokedAt).toBeNull();
    expect(sessions[0]!.device.userAgent).toBe('vitest-agent');

    const account = await db().collection('accounts').findOne({ email: EMAIL });
    expect(account!.lastLoginAt).toBeInstanceOf(Date);
  });

  it('responde igual con la contraseña equivocada y con un correo inexistente', async () => {
    await seedMerchant();

    const claveMal = await login({ email: EMAIL, password: 'OtraClave456' });
    const correoMal = await login({ email: 'nadie@turipat.co', password: PASSWORD });

    expect(claveMal.status).toBe(401);
    expect(correoMal.status).toBe(401);
    expect(claveMal.body.error.message).toBe(correoMal.body.error.message);
    await expect(db().collection('sessions').countDocuments()).resolves.toBe(0);
  });

  it('autentica al turista, que después no llega a las rutas del panel', async () => {
    await seedTourist();

    const res = await login();

    expect(res.status).toBe(200);
    expect(res.body.data.account.role).toBe('tourist');
    expect(res.body.data.accessToken).toEqual(expect.any(String));

    const panel = await request(app)
      .get('/api/v1/merchant/place')
      .set('Authorization', `Bearer ${res.body.data.accessToken}`);
    expect(panel.status).toBe(403);
  });

  it('no deja entrar al panel a una cuenta suspendida', async () => {
    await seedMerchant({ status: 'suspended' });

    const res = await login();

    expect(res.status).toBe(403);
    expect(res.body.error.message).toMatch(/suspendida/i);
    await expect(db().collection('sessions').countDocuments()).resolves.toBe(0);
  });

  it('deja entrar a un comercio todavía pendiente de verificar', async () => {
    await seedMerchant();

    const res = await login();

    expect(res.status).toBe(200);
  });
});

describe('POST /auth/refresh', () => {
  it('renueva el par y deja de aceptar el refresh token anterior', async () => {
    await register();
    const first = await login();
    const oldToken = first.body.data.refreshToken as string;

    const res = await refresh(oldToken);

    expect(res.status).toBe(200);
    expect(res.body.data.refreshToken).not.toBe(oldToken);
    expect(res.body.data.accessToken).toEqual(expect.any(String));

    const replay = await refresh(oldToken);
    expect(replay.status).toBe(401);
    await expect(db().collection('sessions').countDocuments()).resolves.toBe(1);
  });

  it('deja una sola renovación cuando llegan dos en paralelo con el mismo token', async () => {
    await register();
    const session = await login();
    const token = session.body.data.refreshToken as string;

    const [first, second] = await Promise.all([refresh(token), refresh(token)]);

    expect([first.status, second.status].sort()).toEqual([200, 401]);

    const winner = first.status === 200 ? first : second;
    const loser = first.status === 200 ? second : first;
    expect(loser.body.error.message).toMatch(/sesión no válida/i);

    // El token que sobrevive es el del ganador, no uno que la base ya descartó.
    const renew = await refresh(winner.body.data.refreshToken as string);
    expect(renew.status).toBe(200);
  });

  it('revoca la sesión y rechaza la renovación de una cuenta suspendida', async () => {
    await register();
    const session = await login();
    const token = session.body.data.refreshToken as string;
    await db().collection('accounts').updateOne({ email: EMAIL }, { $set: { status: 'suspended' } });

    const res = await refresh(token);

    expect(res.status).toBe(401);
    const stored = await db().collection('sessions').findOne({});
    expect(stored!.revokedAt).toBeInstanceOf(Date);
    expect(stored!.revocationReason).toBe('administrative');
  });

  it('rechaza la renovación de una sesión revocada', async () => {
    await register();
    const session = await login();
    const token = session.body.data.refreshToken as string;
    await logout(token);

    const res = await refresh(token);

    expect(res.status).toBe(401);
  });

  it('rechaza un refresh token que no existe', async () => {
    const res = await refresh('token-que-nunca-existio');

    expect(res.status).toBe(401);
    expect(res.body.error.message).toMatch(/sesión no válida/i);
  });
});

describe('POST /auth/logout', () => {
  it('revoca la sesión en el servidor y el token deja de renovar', async () => {
    await register();
    const session = await login();
    const token = session.body.data.refreshToken as string;

    const res = await logout(token);

    expect(res.status).toBe(204);
    const stored = await db().collection('sessions').findOne({});
    expect(stored!.revokedAt).toBeInstanceOf(Date);
    expect(stored!.revocationReason).toBe('logout');

    const renew = await refresh(token);
    expect(renew.status).toBe(401);
  });

  it('responde 204 al cerrar dos veces o con un token desconocido', async () => {
    await register();
    const session = await login();
    const token = session.body.data.refreshToken as string;

    expect((await logout(token)).status).toBe(204);
    expect((await logout(token)).status).toBe(204);
    expect((await logout('token-inventado')).status).toBe(204);
  });
});

describe('validación de la cuenta en cada request', () => {
  const panel = (token: string) =>
    request(app).get('/api/v1/merchant/place').set('Authorization', `Bearer ${token}`);

  it('un cambio de rol surte efecto sin esperar a que expire el token', async () => {
    await seedMerchant();
    const session = await login();
    const token = session.body.data.accessToken as string;

    expect((await panel(token)).status).not.toBe(403);

    // Un turista no lleva perfil de comercio: el $jsonSchema lo exige así.
    await db()
      .collection('accounts')
      .updateOne({ email: EMAIL }, { $set: { role: 'tourist', merchantProfile: null } });

    expect((await panel(token)).status).toBe(403);
  });

  it('una cuenta suspendida deja de servir en el acto', async () => {
    await seedMerchant();
    const session = await login();
    const token = session.body.data.accessToken as string;

    await db().collection('accounts').updateOne({ email: EMAIL }, { $set: { status: 'suspended' } });

    const res = await panel(token);

    expect(res.status).toBe(403);
    expect(res.body.error.message).toMatch(/suspendida/i);
  });

  it('el token de una cuenta que ya no existe responde 401', async () => {
    await seedMerchant();
    const session = await login();
    const token = session.body.data.accessToken as string;

    await db().collection('accounts').deleteOne({ email: EMAIL });

    expect((await panel(token)).status).toBe(401);
  });
});

describe('protección contra fuerza bruta (S2)', () => {
  const badLogin = () => login({ email: EMAIL, password: 'OtraClave456' });

  it('bloquea la cuenta tras cinco intentos fallidos y responde 429', async () => {
    await seedMerchant();

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      const res = await badLogin();
      expect(res.status, `intento ${attempt}`).toBe(401);
    }

    const bloqueado = await login();
    expect(bloqueado.status).toBe(429);
    expect(bloqueado.body.error.code).toBe('TOO_MANY_REQUESTS');
    expect(bloqueado.body.error.message).toMatch(/minuto/i);
  });

  it('bloquea aunque los cinco intentos lleguen en paralelo', async () => {
    await seedMerchant();

    const attempts = await Promise.all(Array.from({ length: 5 }, () => badLogin()));

    expect(attempts.every((res) => res.status === 401)).toBe(true);
    const cuenta = await db().collection('accounts').findOne({ email: EMAIL });
    expect(cuenta?.lockedUntil).toBeInstanceOf(Date);

    const bloqueado = await login();
    expect(bloqueado.status).toBe(429);
  });

  it('ni la contraseña correcta entra mientras el bloqueo está vigente', async () => {
    await seedMerchant();
    for (let attempt = 1; attempt <= 5; attempt += 1) await badLogin();

    const res = await login();

    expect(res.status).toBe(429);
    await expect(db().collection('sessions').countDocuments()).resolves.toBe(0);
  });

  it('deja entrar cuando el bloqueo venció', async () => {
    await seedMerchant();
    for (let attempt = 1; attempt <= 5; attempt += 1) await badLogin();
    await db()
      .collection('accounts')
      .updateOne({ email: EMAIL }, { $set: { lockedUntil: new Date(Date.now() - 1000) } });

    const res = await login();

    expect(res.status).toBe(200);
    const stored = await db().collection('accounts').findOne({ email: EMAIL });
    expect(stored!.failedAttempts).toBe(0);
    expect(stored!.lockedUntil).toBeNull();
  });

  it('un login correcto limpia los intentos fallidos previos', async () => {
    await seedMerchant();
    await badLogin();
    await badLogin();

    expect((await login()).status).toBe(200);

    const stored = await db().collection('accounts').findOne({ email: EMAIL });
    expect(stored!.failedAttempts).toBe(0);
  });

  it('un correo inexistente nunca bloquea nada, sigue respondiendo 401', async () => {
    for (let attempt = 1; attempt <= 6; attempt += 1) {
      const res = await login({ email: 'nadie@turipat.co', password: 'OtraClave456' });
      expect(res.status, `intento ${attempt}`).toBe(401);
    }
  });
});
