import type { ObjectId } from '../../common/db/collection';

export type PlaceType = 'heritage' | 'business';
export type PlaceStatus = 'draft' | 'published' | 'paused' | 'archived';

export interface PlaceAddress {
  line: string;
  city: string;
  state?: string;
  country?: string;
  reference?: string;
}

export interface GeoPoint {
  type: 'Point';
  /** [longitud, latitud] */
  coordinates: [number, number];
}

export interface PlacePhoto {
  url: string;
  alt?: string;
  sortOrder?: number;
  credit?: string;
}

export interface OpeningSlot {
  /** "HH:mm" en 24 h */
  opensAt: string;
  closesAt: string;
}

export interface OpeningDay {
  /** 1 = lunes … 7 = domingo. Día cerrado = sin tramos. */
  weekday: number;
  slots?: OpeningSlot[];
}

export interface OpeningException {
  /** "YYYY-MM-DD" (America/Bogota) */
  date: string;
  closed?: boolean;
  slots?: OpeningSlot[];
}

export interface PlaceContact {
  phone?: string;
  whatsapp?: string;
  website?: string;
}

/**
 * Documento de `places` (sin `_id`). Espeja `src/database/schema/places.ts`.
 * `places` lo escribe solo este módulo: sitios patrimoniales (admin) y, más adelante,
 * negocios (comerciante).
 */
export interface Place {
  type: PlaceType;
  name: string;
  shortDescription: string;
  culturalDescription?: string;
  address: PlaceAddress;
  location: GeoPoint;
  categories: ObjectId[];
  photos?: PlacePhoto[];
  openingHours: OpeningDay[];
  exceptions?: OpeningException[];
  averageVisitMinutes: number;
  contact?: PlaceContact | null;
  ownerId: ObjectId | null;
  qr: {
    token: string;
    version?: number;
    generatedAt?: Date;
    active?: boolean;
    /** Última descarga del cartel imprimible; se borra al regenerar el QR. */
    printedAt?: Date;
  } | null;
  status: PlaceStatus;
  publishedAt?: Date | null;
  metrics: {
    averageRating: number;
    totalRatings: number;
    totalCheckins: number;
    popularity: number;
    updatedAt?: Date;
  };
  createdById: ObjectId;
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Forma pública de un sitio patrimonial en la API. */
export interface HeritageSiteDto {
  id: string;
  type: 'heritage';
  name: string;
  shortDescription: string;
  culturalDescription: string | null;
  address: PlaceAddress;
  location: { latitude: number; longitude: number };
  categoryIds: string[];
  photos: PlacePhoto[];
  openingHours: OpeningDay[];
  exceptions: OpeningException[];
  averageVisitMinutes: number;
  contact: PlaceContact | null;
  status: PlaceStatus;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Forma que ve el comerciante de **su propio** local. No incluye `ownerId`: quien
 * pregunta ya es el dueño. Sí incluye el token del QR, que es suyo y necesita para M05.
 */
export interface MerchantPlaceDto {
  id: string;
  /** «ID del local» que muestra M05 (ej. `CER-0042`). Calculado, no se guarda. */
  shortCode: string;
  type: 'business';
  name: string;
  shortDescription: string;
  culturalDescription: string | null;
  address: PlaceAddress;
  location: { latitude: number; longitude: number };
  categoryIds: string[];
  photos: PlacePhoto[];
  openingHours: OpeningDay[];
  exceptions: OpeningException[];
  averageVisitMinutes: number;
  contact: PlaceContact | null;
  status: PlaceStatus;
  publishedAt: Date | null;
  qr: { token: string; active: boolean } | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Fila del listado público (T01 «Cerca de ti»): nombre, tipo y distancia
 * respecto a la ubicación del usuario. `distanceM` solo existe si la petición
 * trajo `near` (contrato §5.2); siempre es un entero de metros.
 */
export interface PlaceListItem {
  type: PlaceType;
  name: string;
  distanceM?: number;
}

/** Categoría de un lugar con el nombre ya resuelto (ficha pública, contrato §5.3). */
export interface PlaceCategoryRef {
  id: string;
  name: string;
}

/**
 * Ficha pública de un lugar (contrato §5.3, primera rebanada; mockup 10 · T07):
 * horario, dirección, categorías con nombre y puntaje con sus calificaciones.
 * `categories` viene resuelta a `{ id, name }` y `rating` sale de `places.metrics`.
 * Los demás campos de `PlacePublic` llegan en las siguientes rebanadas.
 */
export interface PlacePublicDetailDto {
  _id: string;
  type: PlaceType;
  name: string;
  categories: PlaceCategoryRef[];
  address: PlaceAddress;
  openingHours: OpeningDay[];
  exceptions: OpeningException[];
  rating: { average: number; total: number };
}
