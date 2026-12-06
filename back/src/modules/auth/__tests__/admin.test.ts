import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../../app';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../../../common/test/test-database';
import { createAdminAccount } from '../auth.service';

const app = createApp();
const PASSWORD = 'ClaveDeAdmin123';
const EMAIL = 'admin@turipat.co';

beforeAll(startTestDatabase, 120_000);
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);

describe('createAdminAccount (npm run admin:create)', () => {
  it('crea un admin activo sin guardar la contraseña en claro', async () => {
    const account = await createAdminAccount({
      name: 'Admin',
      email: 'Admin@Turipat.CO',
      password: PASSWORD,
    });

    expect(account).toMatchObject({ email: EMAIL, role: 'admin', status: 'active' });
    const stored = await mongoose.connection.db!.collection('accounts').findOne({ email: EMAIL });
    expect(stored?.passwordHash).not.toContain(PASSWORD);
  });

  it('entra con POST /auth/login y su Bearer abre los endpoints /admin/*', async () => {
    await createAdminAccount({ name: 'Admin', email: EMAIL, password: PASSWORD });

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: EMAIL, password: PASSWORD });
    const categories = await request(app)
      .get('/api/v1/admin/categories')
      .set('Authorization', `Bearer ${login.body.data.accessToken}`);

    expect(login.status).toBe(200);
    expect(login.body.data.account.role).toBe('admin');
    expect(categories.status).toBe(200);
  });

  it('no crea un segundo admin con el mismo correo', async () => {
    await createAdminAccount({ name: 'Admin', email: EMAIL, password: PASSWORD });

    await expect(
      createAdminAccount({ name: 'Otro', email: EMAIL, password: PASSWORD }),
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(await mongoose.connection.db!.collection('accounts').countDocuments()).toBe(1);
  });
});
