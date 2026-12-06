import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_URL } from '@core/config/api.config';
import { ApiResponse } from '@core/models/api.model';
import {
  CATEGORY_ICONS,
  Category,
  CategoryIcon,
  CategoryInput,
  PlaceKind,
} from '../models/admin.model';

/** Categoría como la devuelve el back (`catalog.model.ts`). */
interface CategoryDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  icon: string | null;
  appliesTo: PlaceKind[];
  active: boolean;
  /** Solo en `GET /admin/categories` (#27); `0` en back anteriores. */
  placesCount?: number;
}

const unwrap = <T>(response: ApiResponse<T>): T => response.data;

const toCategory = (dto: CategoryDto): Category => ({
  id: dto.id,
  code: dto.code,
  name: dto.name,
  description: dto.description ?? '',
  places: dto.placesCount ?? 0,
  active: dto.active,
  appliesTo: dto.appliesTo,
  icon: (CATEGORY_ICONS as readonly string[]).includes(dto.icon ?? '')
    ? (dto.icon as CategoryIcon)
    : 'star',
});

/**
 * `code` del back (inmutable, minúsculas, números y guiones) a partir del nombre:
 * «Música tradicional» → `musica-tradicional`.
 */
export const toCategoryCode = (name: string): string =>
  name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

/**
 * HTTP del catálogo del back. Sin estado.
 *
 * - Listar (con inactivas y `placesCount`): `GET /admin/categories`.
 * - Crear y editar: `POST /categories` y `PATCH /categories/:id` (solo admin; el `code` no cambia).
 */
@Service()
export class CategoriesApi {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_URL);

  list(): Observable<Category[]> {
    return this.http
      .get<ApiResponse<CategoryDto[]>>(`${this.api}/admin/categories`)
      .pipe(map((response) => unwrap(response).map(toCategory)));
  }

  create(input: CategoryInput): Observable<Category> {
    return this.http
      .post<ApiResponse<CategoryDto>>(`${this.api}/categories`, {
        code: toCategoryCode(input.name),
        name: input.name.trim(),
        description: input.description.trim(),
        icon: input.icon,
        appliesTo: input.appliesTo,
        active: input.active,
      })
      .pipe(map((response) => toCategory(unwrap(response))));
  }

  /** Edita o activa/desactiva. El back devuelve la categoría sin `placesCount`. */
  update(id: string, patch: Partial<CategoryInput>): Observable<Category> {
    const body = {
      ...(patch.name !== undefined && { name: patch.name.trim() }),
      ...(patch.description !== undefined && { description: patch.description.trim() }),
      ...(patch.icon !== undefined && { icon: patch.icon }),
      ...(patch.appliesTo !== undefined && { appliesTo: patch.appliesTo }),
      ...(patch.active !== undefined && { active: patch.active }),
    };
    return this.http
      .patch<ApiResponse<CategoryDto>>(`${this.api}/categories/${encodeURIComponent(id)}`, body)
      .pipe(map((response) => toCategory(unwrap(response))));
  }
}
