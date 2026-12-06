import { Service, inject } from '@angular/core';
import { MOCK_DELAY_MS, MOCK_MERCHANT } from '@core/mocks/mock-auth.api';
import { AuthStore } from '@core/services/auth.store';
import { Observable, map, timer } from 'rxjs';
import { DailyVisits, MerchantDashboard, Onboarding } from '../models/dashboard.model';
import { DashboardApi } from '../services/dashboard.api';

/** Visitas del mockup M03 (Lun…Dom): suman 165. */
const LA_CEIBA_VISITS = [14, 18, 12, 22, 31, 40, 28] as const;

const STEP_LABELS = {
  account: 'Crear tu cuenta',
  profile: 'Completar tu perfil',
  story: 'Escribir la historia de tu local',
  qr: 'Imprimir tu código QR',
  promotion: 'Publicar otra promoción',
} as const;

const onboarding = (done: readonly (keyof typeof STEP_LABELS)[]): Onboarding => {
  const steps = (Object.keys(STEP_LABELS) as (keyof typeof STEP_LABELS)[]).map((id) => ({
    id,
    label: STEP_LABELS[id],
    done: done.includes(id),
  }));
  return { completed: done.length, total: steps.length, steps };
};

/** Día «AAAA-MM-DD» del calendario local, `daysAgo` días antes de hoy. */
const dayKey = (daysAgo: number): string => {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/** Siete días terminando hoy, el más antiguo primero. */
const lastSevenDays = (visits: readonly number[]): DailyVisits[] =>
  Array.from({ length: 7 }, (_, index) => {
    const date = dayKey(6 - index);
    const jsDay = new Date(`${date}T12:00:00Z`).getUTCDay();
    return { date, weekday: jsDay === 0 ? 7 : jsDay, visits: visits[index] ?? 0 };
  });

/**
 * Sustituto de `DashboardApi` sin back (`environment.useMocks`): misma forma que
 * `GET /merchant/dashboard`. El comercio de prueba «La Ceiba» ve las cifras del mockup M03 (165
 * visitas, 40 cupones, 2 promociones con 1 al límite, 4,7 de calificación, 2 de 5 pasos); cualquier
 * otro comercio ve el estado vacío, como un comercio recién registrado sin local.
 */
@Service({ autoProvided: false })
export class MockDashboardApi implements Pick<DashboardApi, 'get'> {
  private readonly auth = inject(AuthStore);
  private readonly delay = inject(MOCK_DELAY_MS);

  get(): Observable<MerchantDashboard> {
    const account = this.auth.account();
    const demo = account?.email === MOCK_MERCHANT.email;

    return timer(this.delay).pipe(
      map(() =>
        demo
          ? {
              business: { name: account?.name ?? 'La Ceiba', placeId: 'taller-ceramica-la-ceiba' },
              today: dayKey(0),
              summary: {
                visits: 165,
                couponsRedeemed: 40,
                redemptionRate: 24,
                activePromotions: 2,
                promotionsAtLimitToday: 1,
                ratingAverage: 4.7,
                ratingCount: 38,
              },
              visitsByDay: lastSevenDays(LA_CEIBA_VISITS),
              onboarding: onboarding(['account', 'profile']),
            }
          : {
              business: { name: account?.name ?? '', placeId: null },
              today: dayKey(0),
              summary: {
                visits: 0,
                couponsRedeemed: 0,
                redemptionRate: 0,
                activePromotions: 0,
                promotionsAtLimitToday: 0,
                ratingAverage: 0,
                ratingCount: 0,
              },
              visitsByDay: lastSevenDays([]),
              onboarding: onboarding(['account']),
            },
      ),
    );
  }
}
