import { Service, inject } from '@angular/core';
import { Observable, map, timer } from 'rxjs';
import { PromotionBrief } from '../models/promotion.model';
import { PromotionsApi } from '../services/promotions.api';
import { MOCK_DELAY_MS } from './mock-auth.api';
import { MOCK_PLACE_PROMOTIONS } from './mock-promotions.data';

/**
 * Sustituto de `PromotionsApi` sin back (`environment.useMocks`): mismo contrato que
 * `GET /promotions?placeId=`. Un lugar sin promociones de ejemplo responde lista vacía, como el
 * back cuando no hay nada vigente.
 */
@Service({ autoProvided: false })
export class MockPromotionsApi implements Pick<PromotionsApi, 'listByPlace'> {
  private readonly delay = inject(MOCK_DELAY_MS);

  listByPlace(placeId: string): Observable<PromotionBrief[]> {
    return timer(this.delay).pipe(map(() => [...(MOCK_PLACE_PROMOTIONS[placeId] ?? [])]));
  }
}
