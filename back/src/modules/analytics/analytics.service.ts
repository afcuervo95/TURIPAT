import { getCollection, type ObjectId } from '../../common/db/collection';
import type { Place } from '../places/places.model';
import type { Promotion } from '../promotions/promotions.model';
import { getTodayInBogota } from '../itineraries/engine/business-date';
import type { DailyVisitsDto, MerchantDashboardDto, OnboardingStepDto } from './analytics.model';

const places = () => getCollection<Place>('places');
const promotions = () => getCollection<Promotion>('promotions');
const checkins = () =>
  getCollection<{ placeId: ObjectId; day: string; result: string }>('checkins');
const coupons = () =>
  getCollection<{ placeId: ObjectId; status: string; redeemedAt: Date | null }>('coupons');
const counters = () =>
  getCollection<{ promotionId: ObjectId; date: string; issued: number }>('promotionCounters');
const accounts = () => getCollection<{ name: string }>('accounts');

/** Tamaño de la ventana del panel: hoy y los 6 días anteriores. */
const WINDOW_DAYS = 7;
/** Colombia no tiene horario de verano: America/Bogota es siempre UTC−5. */
const BOGOTA_OFFSET = '-05:00';
const DAY_MS = 24 * 60 * 60 * 1000;

/** Suma días a un día de negocio "YYYY-MM-DD" (aritmética de calendario, sin zonas). */
export const addDays = (day: string, amount: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + amount * DAY_MS).toISOString().slice(0, 10);

/** 1 = lunes … 7 = domingo. */
const weekdayOf = (day: string): number => {
  const jsDay = new Date(`${day}T00:00:00Z`).getUTCDay();
  return jsDay === 0 ? 7 : jsDay;
};

/** Instante en que empieza un día de negocio en Bogotá. */
const startOfDay = (day: string): Date => new Date(`${day}T00:00:00${BOGOTA_OFFSET}`);

const ONBOARDING_LABELS = {
  account: 'Crear tu cuenta',
  profile: 'Completar tu perfil',
  story: 'Escribir la historia de tu local',
  qr: 'Imprimir tu código QR',
  promotion: 'Publicar otra promoción',
} as const;

const buildOnboarding = (done: Record<keyof typeof ONBOARDING_LABELS, boolean>) => {
  const steps: OnboardingStepDto[] = (
    Object.keys(ONBOARDING_LABELS) as (keyof typeof ONBOARDING_LABELS)[]
  ).map((id) => ({ id, label: ONBOARDING_LABELS[id], done: done[id] }));
  return { completed: steps.filter((step) => step.done).length, total: steps.length, steps };
};

const buildWindow = (today: string): string[] =>
  Array.from({ length: WINDOW_DAYS }, (_, index) => addDays(today, index - (WINDOW_DAYS - 1)));

const emptyVisits = (days: string[]): DailyVisitsDto[] =>
  days.map((date) => ({ date, weekday: weekdayOf(date), visits: 0 }));

/** Cuántas de las promociones activas ya agotaron su límite diario o total. */
const countPromotionsAtLimit = async (
  active: { _id: ObjectId; limit: Promotion['limit'] }[],
  today: string,
): Promise<number> => {
  const limited = active.filter(({ limit }) => limit.perDay !== null || limit.total !== null);
  if (limited.length === 0) {
    return 0;
  }
  const totals = await counters()
    .aggregate<{ _id: ObjectId; total: number; today: number }>([
      { $match: { promotionId: { $in: limited.map(({ _id }) => _id) } } },
      {
        $group: {
          _id: '$promotionId',
          total: { $sum: '$issued' },
          today: { $sum: { $cond: [{ $eq: ['$date', today] }, '$issued', 0] } },
        },
      },
    ])
    .toArray();
  const byPromotion = new Map(totals.map((row) => [row._id.toHexString(), row]));

  return limited.filter(({ _id, limit }) => {
    const issued = byPromotion.get(_id.toHexString());
    const todayIssued = issued?.today ?? 0;
    const totalIssued = issued?.total ?? 0;
    return (
      (limit.perDay !== null && todayIssued >= limit.perDay) ||
      (limit.total !== null && totalIssued >= limit.total)
    );
  }).length;
};

/**
 * M03 · Resumen del comercio. Agrega en vivo (sin `dailyMetrics`, que todavía no escribe nadie)
 * lo ocurrido en el local de la sesión durante los últimos 7 días. Si el comercio aún no
 * registró su local, responde con ceros para que el front muestre el estado vacío.
 */
export const getMerchantDashboard = async (
  accountId: ObjectId,
  now = new Date(),
): Promise<MerchantDashboardDto> => {
  const today = getTodayInBogota(now);
  const days = buildWindow(today);
  const place = await places().findOne({ ownerId: accountId, deletedAt: null });

  if (!place) {
    const account = await accounts().findOne({ _id: accountId }, { projection: { name: 1 } });
    return {
      business: { name: account?.name ?? '', placeId: null },
      today,
      summary: {
        visits: 0,
        couponsRedeemed: 0,
        redemptionRate: 0,
        activePromotions: 0,
        promotionsAtLimitToday: 0,
        ratingAverage: 0,
        ratingCount: 0,
      },
      visitsByDay: emptyVisits(days),
      onboarding: buildOnboarding({
        account: true,
        profile: false,
        story: false,
        qr: false,
        promotion: false,
      }),
    };
  }

  const placeId = place._id;
  const from = days[0] as string;

  const [visitRows, couponsRedeemed, activePromotions, publishedPromotion] = await Promise.all([
    checkins()
      .aggregate<{ _id: string; visits: number }>([
        { $match: { placeId, result: 'success', day: { $gte: from, $lte: today } } },
        { $group: { _id: '$day', visits: { $sum: 1 } } },
      ])
      .toArray(),
    coupons().countDocuments({
      placeId,
      status: 'redeemed',
      redeemedAt: { $gte: startOfDay(from), $lt: startOfDay(addDays(today, 1)) },
    }),
    promotions()
      .find(
        {
          placeId,
          status: 'active',
          'validity.from': { $lte: now },
          'validity.to': { $gte: now },
        },
        { projection: { limit: 1 } },
      )
      .toArray(),
    promotions().findOne({ placeId, status: { $ne: 'draft' } }, { projection: { _id: 1 } }),
  ]);

  const visitsByDate = new Map(visitRows.map((row) => [row._id, row.visits]));
  const visitsByDay = days.map<DailyVisitsDto>((date) => ({
    date,
    weekday: weekdayOf(date),
    visits: visitsByDate.get(date) ?? 0,
  }));
  const visits = visitsByDay.reduce((sum, day) => sum + day.visits, 0);

  return {
    business: { name: place.name, placeId: placeId.toHexString() },
    today,
    summary: {
      visits,
      couponsRedeemed,
      redemptionRate: visits === 0 ? 0 : Math.round((couponsRedeemed / visits) * 100),
      activePromotions: activePromotions.length,
      promotionsAtLimitToday: await countPromotionsAtLimit(activePromotions, today),
      ratingAverage: place.metrics.averageRating,
      ratingCount: place.metrics.totalRatings,
    },
    visitsByDay,
    onboarding: buildOnboarding({
      account: true,
      profile: true,
      story: Boolean(place.culturalDescription?.trim()),
      qr: Boolean(place.qr?.printedAt),
      promotion: publishedPromotion !== null,
    }),
  };
};
