import {
  CategoryRef,
  ItineraryDetail,
  ItineraryStopDetail,
  ReplacementCandidate,
} from '@core/models/itinerary.model';
import { ItineraryStop, ItinerarySummary, PlaceSuggestion } from '../models/itinerary.model';

/** Paradas que caben en la lista sin deslizar (mockup 08). */
const VISIBLE_STOPS = 4;

const firstCategory = (categories: readonly CategoryRef[] | undefined): string =>
  categories?.[0]?.name ?? '';

/** Parada del back → tarjeta de la vista. */
export const toStop = (stop: ItineraryStopDetail, selectedId: string | null): ItineraryStop => ({
  id: stop.placeId,
  name: stop.name,
  category: firstCategory(stop.categories),
  visitMinutes: stop.durationMinutes,
  distanceMeters: stop.distanceM,
  travelMinutes: stop.travelMinutes,
  arrivalTime: stop.arrivalTime,
  lat: stop.location.latitude,
  lng: stop.location.longitude,
  // «Lugar tranquilo» depende de la afluencia (RF-24), que el back aún no expone.
  quiet: false,
  selected: stop.placeId === selectedId,
});

/** Paradas en orden de visita (`sortOrder`). */
export const toStops = (detail: ItineraryDetail, selectedId: string | null): ItineraryStop[] =>
  [...detail.stops]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((stop) => toStop(stop, selectedId));

/** «5 de diciembre» a partir de `AAAA-MM-DD`, leída como fecha local. */
const formatDay = (date: string): string => {
  const [year, month, day] = date.split('-').map(Number);
  if (!year || !month || !day) return date;
  return new Date(year, month - 1, day).toLocaleDateString('es-CO', {
    day: 'numeric',
    month: 'long',
  });
};

/** Resumen de la cabecera con los totales reales del back (visitas + traslados). */
export const toSummary = (detail: ItineraryDetail): ItinerarySummary => ({
  title: detail.title ?? `Ruta del ${formatDay(detail.parameters.date)}`,
  totalMinutes: detail.totals.durationMinutes,
  totalMeters: detail.totals.distanceM,
  stopCount: detail.totals.stops,
  pendingCount: Math.max(0, detail.totals.stops - VISIBLE_STOPS),
});

/** Candidato de reemplazo del back → sugerencia de la hoja T06. */
export const toSuggestion = (candidate: ReplacementCandidate): PlaceSuggestion => ({
  id: candidate.placeId,
  name: candidate.name,
  category: firstCategory(candidate.categories),
  distanceMeters: candidate.distanceM,
  visitMinutes: candidate.averageVisitMinutes,
  // El back solo sugiere lugares abiertos en la ventana del plan.
  openInWindow: true,
});
