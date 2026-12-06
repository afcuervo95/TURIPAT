import { TestBed } from '@angular/core/testing';
import { ApiError } from '@core/models/api.model';
import { AuthStore } from '@core/services/auth.store';
import { Observable, Subject, of, throwError } from 'rxjs';
import { MerchantDashboard } from '../models/dashboard.model';
import { DashboardApi } from './dashboard.api';
import { DashboardStore } from './dashboard.store';

const dashboard = (name: string): MerchantDashboard => ({
  business: { name, placeId: null },
  today: '2026-10-20',
  summary: {
    visits: 0,
    couponsRedeemed: 0,
    redemptionRate: 0,
    activePromotions: 0,
    promotionsAtLimitToday: 0,
    ratingAverage: 0,
    ratingCount: 0,
  },
  visitsByDay: [],
  onboarding: { completed: 1, total: 5, steps: [] },
});

const apiError: ApiError = { status: 0, code: 'OFFLINE', message: 'Sin conexión', fieldErrors: {} };

describe('DashboardStore', () => {
  let store: DashboardStore;
  let accountId: string | null;
  let next: () => Observable<MerchantDashboard>;

  beforeEach(() => {
    accountId = 'a1';
    next = () => of(dashboard('La Ceiba'));
    TestBed.configureTestingModule({
      providers: [
        { provide: DashboardApi, useValue: { get: () => next() } },
        { provide: AuthStore, useValue: { account: () => (accountId ? { id: accountId } : null) } },
      ],
    });
    store = TestBed.inject(DashboardStore);
  });

  it('empieza vacío y sin cargar', () => {
    expect(store.data()).toBeNull();
    expect(store.loading()).toBe(false);
    expect(store.error()).toBeNull();
  });

  it('carga el resumen y deja de estar cargando', () => {
    store.load();

    expect(store.data()?.business.name).toBe('La Ceiba');
    expect(store.loading()).toBe(false);
  });

  it('marca «cargando» mientras espera la respuesta', () => {
    const pending = new Subject<MerchantDashboard>();
    next = () => pending;

    store.load();
    expect(store.loading()).toBe(true);

    pending.next(dashboard('La Ceiba'));
    pending.complete();
    expect(store.loading()).toBe(false);
  });

  it('guarda el error del back y «Reintentar» lo limpia al volver a cargar', () => {
    next = () => throwError(() => apiError);
    store.load();
    expect(store.error()).toEqual(apiError);
    expect(store.data()).toBeNull();

    next = () => of(dashboard('La Ceiba'));
    store.load();
    expect(store.error()).toBeNull();
    expect(store.data()).not.toBeNull();
  });

  it('al recargar con la misma cuenta conserva lo último que mostró', () => {
    store.load();
    const pending = new Subject<MerchantDashboard>();
    next = () => pending;

    store.load();

    expect(store.data()?.business.name).toBe('La Ceiba');
    expect(store.loading()).toBe(true);
  });

  it('si cambió la cuenta descarta las cifras de la anterior antes de pedir las nuevas', () => {
    store.load();
    accountId = 'a2';
    const pending = new Subject<MerchantDashboard>();
    next = () => pending;

    store.load();

    expect(store.data()).toBeNull();
  });
});
