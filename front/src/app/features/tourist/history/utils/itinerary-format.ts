import { ItinerarySummary } from '@core/models/itinerary.model';

const DAY_MONTH = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long' });

/** `AAAA-MM-DD` como fecha local (sin el corrimiento de zona horaria de `new Date('AAAA-MM-DD')`). */
const parseDate = (date: string): Date | null => {
  const [year, month, day] = date.split('-').map(Number);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day);
};

/** «5 de diciembre». Si la fecha no tiene el formato esperado, la deja como viene. */
export const formatDate = (date: string): string => {
  const parsed = parseDate(date);
  return parsed ? DAY_MONTH.format(parsed) : date;
};

/** Título de la tarjeta: el que puso el turista o «Ruta del 5 de diciembre». */
export const itineraryTitle = (itinerary: ItinerarySummary): string =>
  itinerary.title ?? `Ruta del ${formatDate(itinerary.date)}`;

/** «4 h 50 min», «3 h», «45 min». */
export const formatDuration = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
};

/** «850 m» por debajo de 1 km; «3,2 km» desde ahí. */
export const formatDistance = (meters: number): string =>
  meters < 1000
    ? `${Math.round(meters)} m`
    : `${(meters / 1000).toLocaleString('es-CO', { maximumFractionDigits: 1 })} km`;

/** «1 parada», «4 paradas». */
export const formatStops = (stops: number): string =>
  stops === 1 ? '1 parada' : `${stops} paradas`;
