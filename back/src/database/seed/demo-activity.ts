import { randomUUID } from 'node:crypto';
import { getCollection, type ObjectId } from '../../common/db/collection';
import { logger } from '../../common/utils/logger';
import type { Account } from '../../modules/auth/auth.model';
import { createTouristSchema } from '../../modules/auth/auth.schema';
import { registerTourist } from '../../modules/auth/auth.service';
import { generatePassword } from '../../modules/auth/password';
import { addDays } from '../../modules/analytics/analytics.service';
import { getTodayInBogota } from '../../modules/itineraries/engine/business-date';
import type { Place } from '../../modules/places/places.model';
import type { Promotion, PromotionDiscountType } from '../../modules/promotions/promotions.model';
import { DEMO_BUSINESSES } from './demo-data';

/**
 * Actividad de prueba para el Resumen del comercio (M03). **Solo para la demo.**
 *
 * Todavía no existen los módulos de check-in, calificaciones ni la creación de promociones,
 * así que estos documentos se insertan directo en sus colecciones (con el mismo esquema
 * validado que usará el código real) para que el panel muestre cifras en vez de ceros.
 * Las calificaciones se reflejan solo en `places.metrics`, que es lo que lee el panel.
 */
export interface DemoPromotion {
  title: string;
  description: string;
  discountType: PromotionDiscountType;
  value: number | null;
  limit: { perDay: number | null; total: number | null };
  /** Cupones ya emitidos hoy; igualar `limit.perDay` deja la promoción «al límite». */
  issuedToday?: number;
}

export interface DemoActivity {
  /** Check-ins válidos por día, del más antiguo (hace 6 días) a hoy. */
  visits: readonly number[];
  /** Cupones redimidos en esos 7 días (se reparten según las visitas). */
  redeemed: number;
  rating: { average: number; count: number };
  /** El comercio ya descargó el cartel del QR. */
  printedQr: boolean;
  promotions: readonly DemoPromotion[];
}

/** Por correo del comercio. Las curvas son distintas para que cada panel se vea diferente. */
export const DEMO_ACTIVITY: Readonly<Record<string, DemoActivity>> = {
  'demo.cafe@turipat.co': {
    visits: [14, 18, 12, 22, 31, 40, 28],
    redeemed: 40,
    rating: { average: 4.7, count: 38 },
    printedQr: true,
    promotions: [
      {
        title: '2x1 en café filtrado (demo)',
        description: 'Dos cafés filtrados de origen por el precio de uno.',
        discountType: 'product',
        value: null,
        limit: { perDay: 10, total: 200 },
        issuedToday: 10,
      },
      {
        title: '15 % en bolsa de café de origen (demo)',
        description: 'Descuento en la bolsa de 250 g tostada en el local.',
        discountType: 'percentage',
        value: 15,
        limit: { perDay: 20, total: null },
        issuedToday: 3,
      },
    ],
  },
  'demo.artesanias@turipat.co': {
    visits: [6, 9, 5, 11, 14, 18, 12],
    redeemed: 12,
    rating: { average: 4.5, count: 21 },
    printedQr: false,
    promotions: [
      {
        title: '10 % en artesanías de guadua (demo)',
        description: 'Descuento en piezas de guadua y fique hechas en el taller.',
        discountType: 'percentage',
        value: 10,
        limit: { perDay: 15, total: null },
        issuedToday: 2,
      },
    ],
  },
  'demo.fonda@turipat.co': {
    visits: [3, 4, 2, 5, 7, 9, 6],
    redeemed: 0,
    rating: { average: 4.2, count: 9 },
    printedQr: false,
    promotions: [],
  },
};

const DAY_MS = 24 * 60 * 60 * 1000;
const DEMO_TOURIST_EMAIL = 'demo.turista@turipat.co';
/** Marca de los check-ins sembrados: permite no duplicarlos al volver a correr el seed. */
const DEMO_QR_TOKEN = 'demo-seed';

const bogotaInstant = (day: string, time: string): number => Date.parse(`${day}T${time}-05:00`);

/** Reparte `total` entre los días en proporción a las visitas, sin perder ni inventar cupones. */
const distribute = (visits: readonly number[], total: number): number[] => {
  const sum = visits.reduce((acc, value) => acc + value, 0);
  if (sum === 0 || total === 0) {
    return visits.map(() => 0);
  }
  const shares = visits.map((value) => Math.floor((value * total) / sum));
  let remainder = total - shares.reduce((acc, value) => acc + value, 0);
  for (
    let index = shares.length - 1;
    remainder > 0;
    index = (index - 1 + shares.length) % shares.length
  ) {
    shares[index] = (shares[index] ?? 0) + 1;
    remainder -= 1;
  }
  return shares;
};

/** Turista de prueba, dueño de los cupones redimidos (el esquema exige un `ownerId`). */
const ensureDemoTourist = async (): Promise<ObjectId> => {
  const accounts = getCollection<Account>('accounts');
  const existing = await accounts.findOne({ email: DEMO_TOURIST_EMAIL });
  if (existing) {
    return existing._id;
  }
  const dto = await registerTourist(
    createTouristSchema.parse({
      name: 'Turista de prueba (demo)',
      email: DEMO_TOURIST_EMAIL,
      password: generatePassword(),
    }),
  );
  const created = await accounts.findOne({ email: DEMO_TOURIST_EMAIL });
  if (!created) {
    throw new Error(`No se pudo leer la cuenta ${dto.email}`);
  }
  return created._id;
};

const seedPromotions = async (
  place: { _id: ObjectId },
  merchantId: ObjectId,
  activity: DemoActivity,
  today: string,
  now: Date,
): Promise<ObjectId | null> => {
  const promotions = getCollection<Promotion>('promotions');
  const counters = getCollection<Record<string, unknown>>('promotionCounters');
  let firstId: ObjectId | null = null;

  for (const demo of activity.promotions) {
    const filter = { placeId: place._id, title: demo.title };
    let promotion = await promotions.findOne(filter);
    if (!promotion) {
      const { insertedId } = await promotions.insertOne({
        placeId: place._id,
        ownerId: merchantId,
        title: demo.title,
        description: demo.description,
        discountType: demo.discountType,
        value: demo.value,
        currency: 'COP',
        validity: {
          from: new Date(now.getTime() - 3 * DAY_MS),
          to: new Date(now.getTime() + 30 * DAY_MS),
        },
        limit: demo.limit,
        status: 'active',
        createdAt: now,
        updatedAt: now,
      } as never);
      promotion = await promotions.findOne({ _id: insertedId });
    } else if (promotion.validity.to < now) {
      // La demo se puede volver a correr semanas después: se renueva la vigencia.
      await promotions.updateOne(
        { _id: promotion._id },
        {
          $set: {
            'validity.to': new Date(now.getTime() + 30 * DAY_MS),
            status: 'active',
            updatedAt: now,
          },
        },
      );
    }
    if (!promotion) {
      throw new Error(`No se pudo leer la promoción ${demo.title}`);
    }
    firstId ??= promotion._id;

    if (demo.issuedToday !== undefined) {
      await counters.updateOne(
        { promotionId: promotion._id, date: today },
        { $set: { issued: demo.issuedToday, updatedAt: now }, $setOnInsert: { redeemed: 0 } },
        { upsert: true },
      );
    }
  }
  return firstId;
};

const seedCheckins = async (
  place: { _id: ObjectId; location: Place['location'] },
  days: readonly string[],
  visits: readonly number[],
  now: Date,
): Promise<void> => {
  const checkins = getCollection<Record<string, unknown>>('checkins');
  for (const [index, day] of days.entries()) {
    const target = visits[index] ?? 0;
    const existing = await checkins.countDocuments({
      placeId: place._id,
      day,
      qrToken: DEMO_QR_TOKEN,
    });
    if (existing >= target) continue;

    const opens = bogotaInstant(day, '09:00:00');
    const docs = Array.from({ length: target - existing }, (_, n) => ({
      placeId: place._id,
      author: { type: 'anonymous', anonymousId: randomUUID() },
      occurredAt: new Date(Math.min(opens + (existing + n) * 11 * 60_000, now.getTime() - 1000)),
      day,
      location: place.location,
      distanceM: 5 + (((existing + n) * 7) % 40),
      qrToken: DEMO_QR_TOKEN,
      result: 'success',
      itineraryId: null,
      createdAt: now,
    }));
    await checkins.insertMany(docs as never);
  }
};

const seedRedeemedCoupons = async (
  place: { _id: ObjectId },
  merchantId: ObjectId,
  promotionId: ObjectId,
  touristId: ObjectId,
  position: number,
  days: readonly string[],
  perDay: readonly number[],
  now: Date,
): Promise<void> => {
  const coupons = getCollection<Record<string, unknown>>('coupons');
  for (const [index, day] of days.entries()) {
    const target = perDay[index] ?? 0;
    const prefix = `D${position}${day.replaceAll('-', '')}`;
    const existing = await coupons.countDocuments({
      placeId: place._id,
      code: { $regex: `^${prefix}` },
    });
    if (existing >= target) continue;

    const noon = bogotaInstant(day, '12:00:00');
    const docs = Array.from({ length: target - existing }, (_, n) => {
      const redeemedAt = new Date(
        Math.min(noon + (existing + n) * 3 * 60_000, now.getTime() - 60_000),
      );
      return {
        code: `${prefix}${String(existing + n + 1).padStart(2, '0')}`,
        promotionId,
        placeId: place._id,
        ownerId: touristId,
        status: 'redeemed',
        issuedAt: new Date(redeemedAt.getTime() - 20 * 60_000),
        issueDay: day,
        expiresAt: new Date(redeemedAt.getTime() + DAY_MS),
        redeemedAt,
        redeemedById: merchantId,
        redemptionChannel: 'manual',
        itineraryId: null,
        createdAt: new Date(redeemedAt.getTime() - 20 * 60_000),
      };
    });
    await coupons.insertMany(docs as never);
  }
};

/**
 * Siembra la actividad de los últimos 7 días de los comercios de prueba. Idempotente por día:
 * al volver a correrla solo completa lo que falte, así el panel sigue mostrando la semana actual.
 */
export const seedDemoActivity = async (): Promise<void> => {
  const now = new Date();
  const today = getTodayInBogota(now);
  const days = Array.from({ length: 7 }, (_, index) => addDays(today, index - 6));
  const accounts = getCollection<Account>('accounts');
  const places = getCollection<Place>('places');
  const touristId = await ensureDemoTourist();

  for (const [position, business] of DEMO_BUSINESSES.entries()) {
    const activity = DEMO_ACTIVITY[business.merchant.email];
    const account = await accounts.findOne({ email: business.merchant.email });
    const place = account ? await places.findOne({ ownerId: account._id, deletedAt: null }) : null;
    if (!activity || !account || !place) continue;

    const firstPromotionId = await seedPromotions(place, account._id, activity, today, now);
    await seedCheckins(place, days, activity.visits, now);
    if (firstPromotionId) {
      await seedRedeemedCoupons(
        place,
        account._id,
        firstPromotionId,
        touristId,
        position + 1,
        days,
        distribute(activity.visits, activity.redeemed),
        now,
      );
    }

    // Las calificaciones no tienen módulo todavía: se refleja solo la métrica denormalizada.
    if (place.metrics.totalRatings === 0) {
      await places.updateOne(
        { _id: place._id },
        {
          $set: {
            'metrics.averageRating': activity.rating.average,
            'metrics.totalRatings': activity.rating.count,
            'metrics.updatedAt': now,
          },
        },
      );
    }
    if (activity.printedQr && place.qr && !place.qr.printedAt) {
      await places.updateOne({ _id: place._id }, { $set: { 'qr.printedAt': now } });
    }
    logger.info(`Actividad de prueba lista: ${business.name}`);
  }
};
