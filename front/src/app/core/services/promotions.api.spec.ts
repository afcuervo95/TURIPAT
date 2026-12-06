import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../config/api.config';
import { PromotionsApi } from './promotions.api';

const API = 'http://api.test/api/v1';

describe('PromotionsApi', () => {
  let api: PromotionsApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: API },
      ],
    });
    api = TestBed.inject(PromotionsApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('pide las promociones del lugar con `placeId` y convierte `_id` en `id`', () => {
    let result: unknown;

    api.listByPlace('656000000000000000000007').subscribe((value) => (result = value));

    const req = http.expectOne((r) => r.url === `${API}/promotions`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('placeId')).toBe('656000000000000000000007');
    req.flush({
      success: true,
      data: [
        {
          _id: '657000000000000000000001',
          title: '2x1 en café de origen',
          discountType: 'percentage',
          value: 50,
          expiresAt: '2026-12-31T23:59:59.000Z',
          limit: { perDay: 20, total: 200 },
        },
      ],
    });
    expect(result).toEqual([
      {
        id: '657000000000000000000001',
        title: '2x1 en café de origen',
        discountType: 'percentage',
        value: 50,
        expiresAt: '2026-12-31T23:59:59.000Z',
        limit: { perDay: 20, total: 200 },
      },
    ]);
  });

  it('sin promociones vigentes responde lista vacía', () => {
    let result: unknown;

    api.listByPlace('656000000000000000000008').subscribe((value) => (result = value));

    const req = http.expectOne((r) => r.url === `${API}/promotions`);
    req.flush({ success: true, data: [] });
    expect(result).toEqual([]);
  });
});
