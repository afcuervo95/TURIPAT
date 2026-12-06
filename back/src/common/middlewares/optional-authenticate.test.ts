import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { bearerFor, seedTestActors } from '../test/auth-helpers';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../test/test-database';
import { errorHandler } from './error-handler';
import { optionalAuthenticate, resolveActor } from './optional-authenticate';

const buildApp = () => {
  const app = express();
  app.get('/whoami', optionalAuthenticate, resolveActor, (req, res) => {
    const actor = req.actor;
    res.json(
      actor?.kind === 'account'
        ? { kind: 'account', accountId: actor.accountId.toHexString() }
        : actor,
    );
  });
  app.use(errorHandler);
  return app;
};


beforeAll(startTestDatabase, 120_000);
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);
beforeEach(seedTestActors);

const DEVICE = '3f1a7c9e-5b2d-4e8a-9c41-0d6f2a7b8e15';

describe('optionalAuthenticate + resolveActor', () => {
  it('con token válido actúa como cuenta', async () => {
    const res = await request(buildApp()).get('/whoami').set('Authorization', bearerFor('tourist'));

    expect(res.status).toBe(200);
    expect(res.body.kind).toBe('account');
  });

  it('sin token usa X-Anonymous-Id como turista anónimo', async () => {
    const res = await request(buildApp()).get('/whoami').set('X-Anonymous-Id', DEVICE);

    expect(res.body).toEqual({ kind: 'anonymous', anonymousId: DEVICE });
  });

  it('sin token ni X-Anonymous-Id responde 400', async () => {
    const res = await request(buildApp()).get('/whoami');

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({ success: false, error: { code: 'BAD_REQUEST' } });
  });

  it('rechaza un X-Anonymous-Id que no es UUID', async () => {
    const res = await request(buildApp()).get('/whoami').set('X-Anonymous-Id', 'no-uuid');

    expect(res.status).toBe(400);
  });

  it('un token inválido es 401 aunque venga X-Anonymous-Id (no degrada a anónimo)', async () => {
    const res = await request(buildApp())
      .get('/whoami')
      .set('Authorization', 'Bearer roto')
      .set('X-Anonymous-Id', DEVICE);

    expect(res.status).toBe(401);
  });
});
