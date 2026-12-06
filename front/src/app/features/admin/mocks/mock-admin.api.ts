import { Service, inject } from '@angular/core';
import { Observable, map, switchMap, throwError, timer } from 'rxjs';
import { MOCK_DELAY_MS } from '@core/mocks/mock-auth.api';
import { ApiError } from '@core/models/api.model';
import { Category, CategoryInput, HeritageSite } from '../models/admin.model';
import { CategoriesApi, toCategoryCode } from '../services/categories.api';
import { SitesApi } from '../services/sites.api';

/** Categorías de prueba del admin (solo con `environment.useMocks`). */
export const MOCK_ADMIN_CATEGORIES: readonly Category[] = [
  {
    id: 'cat-plazas',
    code: 'plazas',
    name: 'Plazas y parques',
    description: '',
    places: 3,
    active: true,
    appliesTo: ['heritage'],
    icon: 'leaf',
  },
  {
    id: 'cat-museos',
    code: 'museos',
    name: 'Museos y cultura',
    description: '',
    places: 2,
    active: true,
    appliesTo: ['heritage'],
    icon: 'book',
  },
  {
    id: 'cat-cafes',
    code: 'cafes',
    name: 'Cafés de origen',
    description: '',
    places: 1,
    active: true,
    appliesTo: ['business'],
    icon: 'coffee',
  },
  {
    id: 'cat-naturaleza',
    code: 'naturaleza',
    name: 'Naturaleza',
    description: '',
    places: 0,
    active: false,
    appliesTo: ['heritage', 'business'],
    icon: 'leaf',
  },
];

/** Sitios de prueba del admin. */
export const MOCK_ADMIN_SITES: readonly HeritageSite[] = [
  {
    id: 'site-bolivar',
    name: 'Plaza de Bolívar',
    shortDescription: 'Plaza fundacional con el Bolívar Desnudo',
    description: 'Corazón histórico de la ciudad.',
    addressLine: 'Entre carreras 7 y 8, calles 19 y 20',
    city: 'Pereira',
    categoryIds: ['cat-plazas'],
    visitMinutes: 20,
    openDays: [1, 2, 3, 4, 5, 6, 7],
    opensAt: '05:00',
    closesAt: '23:00',
    lat: '4,81375',
    lng: '-75,69545',
    photos: [],
    published: true,
  },
  {
    id: 'site-lucy',
    name: 'Centro Cultural Lucy Tejada',
    shortDescription: 'Centro cultural con salas de exposición',
    description: '',
    addressLine: 'Calle 10 con Carrera 16',
    city: 'Pereira',
    categoryIds: ['cat-museos'],
    visitMinutes: 40,
    openDays: [1, 2, 3, 4, 5, 6],
    opensAt: '08:00',
    closesAt: '18:00',
    lat: '4,81215',
    lng: '-75,69157',
    photos: [],
    published: false,
  },
];

const fail = (delay: number, status: number, code: string, message: string): Observable<never> => {
  const error: ApiError = { status, code, message, fieldErrors: {} };
  return timer(delay).pipe(switchMap(() => throwError(() => error)));
};

/** Sustituto de `CategoriesApi` sin back. Los cambios viven mientras dure la pestaña. */
@Service({ autoProvided: false })
export class MockCategoriesApi implements Pick<CategoriesApi, 'list' | 'create' | 'update'> {
  private readonly delay = inject(MOCK_DELAY_MS);
  private categories = [...MOCK_ADMIN_CATEGORIES];

  list(): Observable<Category[]> {
    return timer(this.delay).pipe(map(() => [...this.categories]));
  }

  create(input: CategoryInput): Observable<Category> {
    const code = toCategoryCode(input.name);
    if (this.categories.some((category) => category.code === code)) {
      return fail(this.delay, 409, 'CONFLICT', `Ya existe una categoría con el código "${code}"`);
    }
    const created: Category = {
      id: `cat-${code}`,
      code,
      places: 0,
      ...input,
      name: input.name.trim(),
    };
    this.categories = [...this.categories, created];
    return timer(this.delay).pipe(map(() => created));
  }

  update(id: string, patch: Partial<CategoryInput>): Observable<Category> {
    const current = this.categories.find((category) => category.id === id);
    if (!current) return fail(this.delay, 404, 'NOT_FOUND', 'Categoría no encontrada');
    const updated = { ...current, ...patch };
    this.categories = this.categories.map((category) => (category.id === id ? updated : category));
    return timer(this.delay).pipe(map(() => updated));
  }
}

/** Sustituto de `SitesApi` sin back. Las fotos se guardan como URL local del archivo. */
@Service({ autoProvided: false })
export class MockSitesApi implements Pick<
  SitesApi,
  'list' | 'create' | 'update' | 'publish' | 'unpublish' | 'remove' | 'uploadPhoto' | 'removePhoto'
> {
  private readonly delay = inject(MOCK_DELAY_MS);
  private sites = [...MOCK_ADMIN_SITES];

  list(): Observable<HeritageSite[]> {
    return this.respond(() => [...this.sites]);
  }

  create(site: HeritageSite): Observable<HeritageSite> {
    const created = { ...site, id: `site-${Date.now()}`, published: false };
    this.sites = [...this.sites, created];
    return this.respond(() => created);
  }

  update(id: string, site: HeritageSite): Observable<HeritageSite> {
    return this.change(id, (current) => ({
      ...site,
      id,
      photos: current.photos,
      published: current.published,
    }));
  }

  publish(id: string): Observable<HeritageSite> {
    return this.change(id, (current) => ({ ...current, published: true }));
  }

  unpublish(id: string): Observable<HeritageSite> {
    return this.change(id, (current) => ({ ...current, published: false }));
  }

  remove(id: string): Observable<void> {
    if (!this.sites.some((site) => site.id === id)) return this.notFound();
    this.sites = this.sites.filter((site) => site.id !== id);
    return this.respond(() => undefined);
  }

  uploadPhoto(id: string, file: File): Observable<HeritageSite> {
    const url =
      typeof URL.createObjectURL === 'function' ? URL.createObjectURL(file) : `mock://${file.name}`;
    return this.change(id, (current) => ({
      ...current,
      photos: [...current.photos, { url, sortOrder: current.photos.length }],
    }));
  }

  removePhoto(id: string, url: string): Observable<HeritageSite> {
    return this.change(id, (current) => ({
      ...current,
      photos: current.photos
        .filter((photo) => photo.url !== url)
        .map((photo, index) => ({ ...photo, sortOrder: index })),
    }));
  }

  private change(
    id: string,
    apply: (current: HeritageSite) => HeritageSite,
  ): Observable<HeritageSite> {
    const current = this.sites.find((site) => site.id === id);
    if (!current) return this.notFound();
    const updated = apply(current);
    this.sites = this.sites.map((site) => (site.id === id ? updated : site));
    return this.respond(() => updated);
  }

  private respond<T>(value: () => T): Observable<T> {
    return timer(this.delay).pipe(map(value));
  }

  private notFound(): Observable<never> {
    return fail(this.delay, 404, 'NOT_FOUND', 'Sitio patrimonial no encontrado');
  }
}
