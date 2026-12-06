/** Ámbito de una categoría: sitios patrimoniales, negocios o ambos (`appliesTo` del back). */
export type PlaceKind = 'heritage' | 'business';

/** Categoría del catálogo administrativo (A01 · Mockups 41–43 · RF-26). */
export interface Category {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly description: string;
  /** Cantidad de lugares que usan la categoría (`placesCount` del back). */
  readonly places: number;
  readonly active: boolean;
  readonly appliesTo: readonly PlaceKind[];
  /** Ícono del catálogo del sistema de diseño. */
  readonly icon: CategoryIcon;
}

/** Íconos que puede llevar una categoría. */
export type CategoryIcon = 'coffee' | 'face' | 'temple' | 'book' | 'leaf' | 'star' | 'utensils';

/** Íconos que ofrece el selector del formulario de categorías. */
export const CATEGORY_ICONS: readonly CategoryIcon[] = [
  'coffee',
  'face',
  'temple',
  'book',
  'leaf',
  'star',
  'utensils',
];

/** Datos editables de una categoría (crear o editar). */
export interface CategoryInput {
  readonly name: string;
  readonly description: string;
  readonly icon: CategoryIcon;
  readonly active: boolean;
  readonly appliesTo: readonly PlaceKind[];
}

/** Foto de un sitio (URL servida por el back en `MEDIA_BASE_URL`). */
export interface SitePhoto {
  readonly url: string;
  readonly sortOrder: number;
}

/** Día ISO: 1 = lunes … 7 = domingo. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/**
 * Sitio patrimonial del catálogo administrativo (A02 · Mockups 44–46 · RF-26), en la forma que
 * edita el formulario. El horario se edita como un tramo (abre/cierra) para los días elegidos.
 */
export interface HeritageSite {
  /** `null` mientras es un sitio nuevo sin guardar. */
  readonly id: string | null;
  readonly name: string;
  readonly shortDescription: string;
  readonly description: string;
  readonly addressLine: string;
  readonly city: string;
  readonly categoryIds: readonly string[];
  readonly visitMinutes: number;
  readonly openDays: readonly Weekday[];
  readonly opensAt: string;
  readonly closesAt: string;
  /** Coordenadas como texto del formulario (acepta coma o punto decimal). */
  readonly lat: string;
  readonly lng: string;
  readonly photos: readonly SitePhoto[];
  readonly published: boolean;
}
