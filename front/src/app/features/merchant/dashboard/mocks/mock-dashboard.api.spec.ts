import { TestBed } from '@angular/core/testing';
import { MOCK_DELAY_MS, MOCK_MERCHANT } from '@core/mocks/mock-auth.api';
import { AuthStore } from '@core/services/auth.store';
import { firstValueFrom } from 'rxjs';
import { MockDashboardApi } from './mock-dashboard.api';

describe('MockDashboardApi', () => {
  const setup = (email: string, name: string) => {
    TestBed.configureTestingModule({
      providers: [
        MockDashboardApi,
        { provide: MOCK_DELAY_MS, useValue: 0 },
        { provide: AuthStore, useValue: { account: () => ({ id: 'm1', email, name }) } },
      ],
    });
    return TestBed.inject(MockDashboardApi);
  };

  it('el comercio de prueba «La Ceiba» ve las cifras del mockup M03', async () => {
    const dashboard = await firstValueFrom(setup(MOCK_MERCHANT.email, 'La Ceiba').get());

    expect(dashboard.business).toEqual({ name: 'La Ceiba', placeId: 'taller-ceramica-la-ceiba' });
    expect(dashboard.summary).toEqual({
      visits: 165,
      couponsRedeemed: 40,
      redemptionRate: 24,
      activePromotions: 2,
      promotionsAtLimitToday: 1,
      ratingAverage: 4.7,
      ratingCount: 38,
    });
    expect(dashboard.visitsByDay.map((day) => day.visits)).toEqual([14, 18, 12, 22, 31, 40, 28]);
    expect(dashboard.onboarding.completed).toBe(2);
    expect(dashboard.onboarding.steps.map((step) => step.done)).toEqual([
      true,
      true,
      false,
      false,
      false,
    ]);
  });

  it('devuelve siete días seguidos que terminan hoy, con su día de la semana', async () => {
    const { visitsByDay, today } = await firstValueFrom(
      setup(MOCK_MERCHANT.email, 'La Ceiba').get(),
    );

    expect(visitsByDay).toHaveLength(7);
    expect(visitsByDay.at(-1)!.date).toBe(today);
    for (const day of visitsByDay) {
      expect(day.weekday).toBeGreaterThanOrEqual(1);
      expect(day.weekday).toBeLessThanOrEqual(7);
    }
  });

  it('cualquier otro comercio ve el estado vacío, como uno recién registrado', async () => {
    const dashboard = await firstValueFrom(setup('nuevo@correo.com', 'Panadería Nueva').get());

    expect(dashboard.business).toEqual({ name: 'Panadería Nueva', placeId: null });
    expect(dashboard.summary.visits).toBe(0);
    expect(dashboard.visitsByDay.every((day) => day.visits === 0)).toBe(true);
    expect(dashboard.onboarding.completed).toBe(1);
  });
});
