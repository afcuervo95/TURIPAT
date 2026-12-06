import { ItinerarySummary } from '@core/models/itinerary.model';
import { IllustrationKind } from '@shared/ui/illustration/illustration';
import { formatDate, itineraryTitle } from '../utils/itinerary-format';

/** Itinerario guardado (T12 · Mockup 16, RF-04). */
export interface SavedItinerary {
  readonly id: string;
  readonly title: string;
  /** Fecha ya formateada para la vista («Hoy», «12 de octubre»). */
  readonly dateLabel: string;
  readonly stopCount: number;
  readonly durationMinutes: number;
  /** Distancia total; `null` si la ruta no la calculó. */
  readonly distanceMeters: number | null;
  /** Itinerario en curso («En curso»). */
  readonly active: boolean;
  readonly art: IllustrationKind;
}

const ARTS: readonly IllustrationKind[] = ['temple', 'coffee', 'mountains'];

/** Fecha local de hoy como `AAAA-MM-DD` (para distinguir «Hoy»). */
const todayIso = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

/**
 * Adaptador del historial del back (`ItinerarySummary`, capa del equipo) al formato del
 * mockup 16 que consume la tarjeta.
 */
export const toSavedItinerary = (itinerary: ItinerarySummary): SavedItinerary => ({
  id: itinerary.id,
  title: itineraryTitle(itinerary),
  dateLabel: itinerary.date === todayIso() ? 'Hoy' : formatDate(itinerary.date),
  stopCount: itinerary.stops,
  durationMinutes: itinerary.durationMinutes,
  distanceMeters: itinerary.distanceM,
  // «En curso»: el resumen del back aún no trae el estado (punto abierto del contrato).
  active: itinerary.date === todayIso(),
  // Decoración de la tarjeta (decisión del front).
  art: ARTS[itinerary.id.length % ARTS.length],
});
