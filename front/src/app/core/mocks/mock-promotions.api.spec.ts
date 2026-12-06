import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { MOCK_DELAY_MS } from './mock-auth.api';
import { MockPromotionsApi } from './mock-promotions.api';

describe('MockPromotionsApi', () => {
  let api: MockPromotionsApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [MockPromotionsApi, { provide: MOCK_DELAY_MS, useValue: 0 }],
    });
    api = TestBed.inject(MockPromotionsApi);
  });

  it('devuelve las promociones de ejemplo del lugar', async () => {
    const promotions = await firstValueFrom(api.listByPlace('taller-ceramica-la-ceiba'));

    expect(promotions).toHaveLength(1);
    expect(promotions[0]!.id).toBe('promo-artesanias');
    expect(promotions[0]!.title).toBe('10 % en artesanías');
  });

  it('un lugar sin promociones de ejemplo responde lista vacía, como el back', async () => {
    const promotions = await firstValueFrom(api.listByPlace('plaza-de-bolivar'));

    expect(promotions).toEqual([]);
  });
});
