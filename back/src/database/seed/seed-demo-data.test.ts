import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../app';
import {
  clearTestDatabase,
  startTestDatabase,
  stopTestDatabase,
} from '../../common/test/test-database';
import { createAdminAccount } from '../../modules/auth/auth.service';
import { DEMO_BUSINESSES, DEMO_CATEGORIES, DEMO_HERITAGE_SITES } from './demo-data';
import { DEMO_MERCHANT_EMAILS, seedDemoData } from './seed-demo-data';

const app = createApp();
const db = () => mongoose.connection.db!;

beforeAll(startTestDatabase, 120_000);
afterAll(stopTestDatabase);
beforeEach(clearTestDatabase);

const seedAdmin = () =>
  createAdminAccount({ name: 'Admin', email: 'admin@turipat.co', password: 'ClaveDeAdmin123' });

describe('seedDemoData (npm run db:seed:demo)', () => {
  it('sin administrador falla y no escribe nada', async () => {
    await expect(seedDemoData()).rejects.toThrow(/admin:create/);
    expect(await db().collection('categories').countDocuments()).toBe(0);
  });

  it('carga categorías, sitios publicados y negocios con su comercio, cumpliendo el esquema', async () => {
    await seedAdmin();

    const summary = await seedDemoData();

    expect(summary).toMatchObject({
      categories: DEMO_CATEGORIES.length,
      createdSites: DEMO_HERITAGE_SITES.length,
      createdBusinesses: DEMO_BUSINESSES.length,
    });
    expect(summary.merchantPassword).toEqual(expect.any(String));
    expect(await db().collection('places').countDocuments({ status: 'published' })).toBe(
      DEMO_HERITAGE_SITES.length + DEMO_BUSINESSES.length,
    );
    const merchants = await db()
      .collection('accounts')
      .find({ email: { $in: DEMO_MERCHANT_EMAILS } })
      .toArray();
    expect(merchants.map((m) => m.status)).toEqual(['active', 'active', 'active']);
  });

  it('es idempotente: la segunda corrida no duplica ni crea cuentas', async () => {
    await seedAdmin();
    await seedDemoData();

    const again = await seedDemoData();

    expect(again).toEqual({
      categories: DEMO_CATEGORIES.length,
      createdSites: 0,
      createdBusinesses: 0,
      merchantPassword: null,
    });
    expect(await db().collection('places').countDocuments()).toBe(
      DEMO_HERITAGE_SITES.length + DEMO_BUSINESSES.length,
    );
  });

  it('los comercios de prueba entran con la contraseña generada', async () => {
    await seedAdmin();
    const { merchantPassword } = await seedDemoData();

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: DEMO_MERCHANT_EMAILS[0], password: merchantPassword });
    const place = await request(app)
      .get('/api/v1/merchant/place')
      .set('Authorization', `Bearer ${login.body.data.accessToken}`);

    expect(login.status).toBe(200);
    expect(place.body.data.status).toBe('published');
  });

  it('siembra la actividad de la semana y el Resumen del comercio sale con cifras', async () => {
    await seedAdmin();
    const { merchantPassword } = await seedDemoData();

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'demo.cafe@turipat.co', password: merchantPassword });
    const res = await request(app)
      .get('/api/v1/merchant/dashboard')
      .set('Authorization', `Bearer ${login.body.data.accessToken}`);

    expect(res.status).toBe(200);
    const { summary, visitsByDay, onboarding } = res.body.data;
    expect(visitsByDay.map((d: { visits: number }) => d.visits)).toEqual([
      14, 18, 12, 22, 31, 40, 28,
    ]);
    expect(summary).toMatchObject({
      visits: 165,
      couponsRedeemed: 40,
      redemptionRate: 24,
      activePromotions: 2,
      promotionsAtLimitToday: 1,
      ratingAverage: 4.7,
      ratingCount: 38,
    });
    expect(onboarding.completed).toBe(5);
  });

  it('cada comercio de prueba tiene un avance distinto en «Primeros pasos»', async () => {
    await seedAdmin();
    const { merchantPassword } = await seedDemoData();
    const completed: number[] = [];

    for (const email of DEMO_MERCHANT_EMAILS) {
      const login = await request(app)
        .post('/api/v1/auth/login')
        .send({ email, password: merchantPassword });
      const res = await request(app)
        .get('/api/v1/merchant/dashboard')
        .set('Authorization', `Bearer ${login.body.data.accessToken}`);
      completed.push(res.body.data.onboarding.completed);
    }

    expect(completed).toEqual([5, 4, 3]);
  });

  it('volver a correr el seed no duplica check-ins, cupones ni promociones', async () => {
    await seedAdmin();
    await seedDemoData();
    const count = async () => ({
      checkins: await db().collection('checkins').countDocuments(),
      coupons: await db().collection('coupons').countDocuments(),
      promotions: await db().collection('promotions').countDocuments(),
    });
    const first = await count();

    await seedDemoData();

    expect(await count()).toEqual(first);
    expect(first.checkins).toBe(165 + 75 + 36);
    expect(first.coupons).toBe(40 + 12);
    expect(first.promotions).toBe(3);
  });

  it('con los datos de prueba se generan las dos rutas sugeridas en Pereira', async () => {
    await seedAdmin();
    await seedDemoData();
    const categories = await db().collection('categories').find({}).toArray();
    const interests = categories
      .filter((c) => ['plazas-parques', 'iglesias-templos', 'cafes-origen'].includes(c.code))
      .map((c) => c._id.toHexString());

    const res = await request(app)
      .post('/api/v1/itineraries/suggest')
      .send({ parameters: { startTime: '09:00', endTime: '15:00', interests } });

    expect(res.status).toBe(200);
    expect(res.body.data.options).toHaveLength(2);
    expect(res.body.data.options[0].stops.length).toBeGreaterThan(1);
  });
});
