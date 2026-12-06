import { Service, inject } from '@angular/core';
import { Observable, map, timer } from 'rxjs';
import { CatalogCategory } from '../models/catalog.model';
import { CatalogApi } from '../services/catalog.api';
import { MOCK_DELAY_MS } from './mock-auth.api';
import { MOCK_CATEGORY } from './mock-itinerary.data';

/** Categorías de prueba: las mismas de los lugares de `mock-itinerary.data.ts`. */
export const MOCK_CATEGORIES: readonly CatalogCategory[] = Object.values(MOCK_CATEGORY).map(
  (category, index) => ({
    id: category.id,
    code: category.id.replace('cat-', ''),
    name: category.name,
    description: null,
    icon: null,
    appliesTo:
      category.id === 'cat-cafes' || category.id === 'cat-artesanias' ? ['business'] : ['heritage'],
    sortOrder: index,
  }),
);

/** Sustituto de `CatalogApi` sin back (`environment.useMocks`). */
@Service({ autoProvided: false })
export class MockCatalogApi implements Pick<CatalogApi, 'categories'> {
  private readonly delay = inject(MOCK_DELAY_MS);

  categories(): Observable<CatalogCategory[]> {
    return timer(this.delay).pipe(map(() => [...MOCK_CATEGORIES]));
  }
}
