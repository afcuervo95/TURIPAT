import { GeoPoint } from './geo.model';

/** Tipo de lugar del catálogo: sitio patrimonial o comercio local. */
export type PlaceType = 'heritage' | 'business';

/**
 * Lugar de la lista pública (`GET /api/v1/places`). El back solo entrega estos campos: no trae
 * categorías, descripción, fotos ni coordenadas, así que no se deben mostrar como si existieran.
 */
export interface PlaceListItem {
  readonly id: string;
  readonly type: PlaceType;
  readonly name: string;
  /** Metros desde la ubicación enviada en `near`; solo existe si se envió. */
  readonly distanceM?: number;
}

/** Categoría de un lugar con el nombre ya resuelto (`GET /places/:id`). */
export interface PlaceCategoryRef {
  readonly id: string;
  readonly name: string;
}

/** Dirección pública de un lugar. */
export interface PlaceAddress {
  readonly line: string;
  readonly city: string;
}

/** Franja de apertura; las horas van en `HH:mm` de 24 h. */
export interface OpeningSlot {
  readonly opensAt: string;
  readonly closesAt: string;
}

/** Día de la semana (1 = lunes … 7 = domingo) con sus franjas de apertura. */
export interface OpeningDay {
  readonly weekday: number;
  readonly slots: readonly OpeningSlot[];
}

/** Excepción de una fecha concreta (`AAAA-MM-DD`): cierra el lugar o cambia sus franjas. */
export interface OpeningException {
  readonly date: string;
  readonly closed?: boolean;
  readonly slots?: readonly OpeningSlot[];
}

/**
 * Ficha pública de un lugar (`GET /api/v1/places/:id`, mockup 10 · T07). El back no trae fotos,
 * descripción ni coordenadas: no se muestran como si existieran.
 */
export interface PlaceDetail {
  readonly id: string;
  readonly type: PlaceType;
  readonly name: string;
  readonly categories: readonly PlaceCategoryRef[];
  readonly address: PlaceAddress;
  readonly openingHours: readonly OpeningDay[];
  readonly exceptions: readonly OpeningException[];
  readonly rating: { readonly average: number; readonly total: number };
}

/** Filtros de `GET /places`. Sin `near` no hay distancias y la ubicación nunca es obligatoria. */
export interface PlacesQuery {
  readonly near?: GeoPoint;
  /** Radio en metros; el back solo lo acepta junto con `near` (defecto 5000, máximo 50000). */
  readonly radiusM?: number;
  readonly page?: number;
  /** 1–50 (defecto 20). */
  readonly limit?: number;
}
