import type { ObjectId } from '../../common/db/collection';

/** Tipo de lugar al que aplica una categoría (`categories.appliesTo`). */
export type PlaceKind = 'heritage' | 'business';

/**
 * Documento de `categories` (sin `_id`: lo añade `Stored<T>`).
 * Espeja el validador de `src/database/schema/categories.ts`.
 */
export interface Category {
  code: string;
  name: string;
  description?: string;
  icon?: string | null;
  appliesTo: PlaceKind[];
  sortOrder?: number;
  active: boolean;
  createdById?: ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

/** Forma pública de una categoría en la API. */
export interface CategoryDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  icon: string | null;
  appliesTo: PlaceKind[];
  sortOrder: number;
  active: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/** Categoría en la lista del administrador: incluye cuántos lugares la usan. */
export interface AdminCategoryDto extends CategoryDto {
  placesCount: number;
}
