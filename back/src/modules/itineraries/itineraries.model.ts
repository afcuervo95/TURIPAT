import type { ObjectId } from '../../common/db/collection';
import type { GeoPoint } from '../places/places.model';

export type ItineraryStatus = 'active' | 'saved' | 'completed' | 'archived';

export interface ItineraryParameters {
  timezone?: string;
  /** "YYYY-MM-DD" */
  date: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  interests?: ObjectId[];
  originLocation?: GeoPoint | null;
  maxRadiusM?: number;
}

export interface ItineraryStop {
  /** 1..n según el orden del recorrido. */
  sortOrder: number;
  placeId: ObjectId;
  name: string;
  location: GeoPoint;
  categoryIds?: ObjectId[];
  arrivalTime?: string;
  /** Tiempo de visita en el lugar. */
  durationMinutes?: number;
  /** Traslado desde la parada anterior (o desde el origen). */
  travelMinutes?: number;
  distanceM?: number;
}

export interface ItineraryTotals {
  stops: number;
  distanceM: number;
  /** Visitas + traslados. */
  durationMinutes: number;
  travelMinutes?: number;
  calculatedAt?: Date;
}

/** Documento de `itineraries` (sin `_id`). Espeja `src/database/schema/itineraries.ts`. */
export interface Itinerary {
  clientId: string;
  title?: string | null;
  ownerId?: ObjectId | null;
  anonymousId?: string | null;
  origin: 'anonymous' | 'account';
  status: ItineraryStatus;
  parameters: ItineraryParameters;
  stops: ItineraryStop[];
  totals: ItineraryTotals;
  optimizedByTsp?: boolean;
  optimizedAt?: Date | null;
  savedAt?: Date | null;
  deletedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Categoría de una parada con su nombre, para mostrarla sin otra consulta. */
export interface CategoryRefDto {
  id: string;
  name: string;
}

export interface ItineraryStopDto {
  sortOrder: number;
  placeId: string;
  name: string;
  location: { latitude: number; longitude: number };
  categoryIds: string[];
  /** Mismas categorías que `categoryIds`, con nombre (se omiten las que ya no existen). */
  categories: CategoryRefDto[];
  arrivalTime: string | null;
  durationMinutes: number;
  travelMinutes: number;
  distanceM: number;
}

export interface ItinerarySuggestionParametersDto {
  date: string;
  startTime: string;
  endTime: string;
  interests: string[];
  originLocation?: { latitude: number; longitude: number };
}

export interface ItinerarySuggestionOptionDto {
  key: 'A' | 'B';
  label: string;
  summary: string;
  quietPlacesCount: number;
  totals: {
    stops: number;
    distanceM: number;
    durationMinutes: number;
    travelMinutes: number;
  };
  stops: ItineraryStopDto[];
}

export interface ItinerarySuggestionDto {
  parameters: ItinerarySuggestionParametersDto;
  options: [ItinerarySuggestionOptionDto, ItinerarySuggestionOptionDto];
}

/** Fila del historial: lo justo para listar sin traer todas las paradas. */
export interface ItinerarySummaryDto {
  id: string;
  clientId: string;
  title: string | null;
  date: string;
  startTime: string;
  endTime: string;
  stops: number;
  durationMinutes: number;
  distanceM: number;
  savedAt: Date | null;
}

export interface ItineraryDto {
  id: string;
  clientId: string;
  title: string | null;
  status: ItineraryStatus;
  parameters: {
    timezone: string | null;
    date: string;
    startTime: string;
    endTime: string;
    durationMinutes: number;
    interests: string[];
    originLocation: { latitude: number; longitude: number } | null;
    maxRadiusM: number | null;
  };
  stops: ItineraryStopDto[];
  totals: ItineraryTotals;
  optimizedByTsp: boolean;
  optimizedAt: Date | null;
  savedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}
