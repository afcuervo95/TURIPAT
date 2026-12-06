import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '@core/config/api.config';
import { MerchantDashboard } from '../models/dashboard.model';
import { DashboardApi } from './dashboard.api';

const API = 'http://api.test/api/v1';

const dashboard: MerchantDashboard = {
  business: { name: 'La Ceiba', placeId: 'p1' },
  today: '2026-10-20',
  summary: {
    visits: 165,
    couponsRedeemed: 40,
    redemptionRate: 24,
    activePromotions: 2,
    promotionsAtLimitToday: 1,
    ratingAverage: 4.7,
    ratingCount: 38,
  },
  visitsByDay: [{ date: '2026-10-20', weekday: 2, visits: 28 }],
  onboarding: {
    completed: 1,
    total: 5,
    steps: [{ id: 'account', label: 'Crear tu cuenta', done: true }],
  },
};

describe('DashboardApi', () => {
  let api: DashboardApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: API },
      ],
    });
    api = TestBed.inject(DashboardApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('pide GET /merchant/dashboard y entrega solo `data`', () => {
    let result: unknown;

    api.get().subscribe((value) => (result = value));

    const req = http.expectOne(`${API}/merchant/dashboard`);
    expect(req.request.method).toBe('GET');
    req.flush({ success: true, data: dashboard });
    expect(result).toEqual(dashboard);
  });
});
