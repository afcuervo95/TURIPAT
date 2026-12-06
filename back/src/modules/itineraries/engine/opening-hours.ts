import { toMinutes } from '../../../common/schemas/time-geo';
import type { OpeningSlot, Place } from '../../places/places.model';

/** Día ISO de la semana (1 = lunes … 7 = domingo) de una fecha "YYYY-MM-DD". */
export const isoWeekday = (date: string): number => {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = domingo
  return day === 0 ? 7 : day;
};

/** Tramos de apertura de `date`: la excepción de esa fecha manda sobre el horario semanal. */
const slotsFor = (place: Pick<Place, 'openingHours' | 'exceptions'>, date: string): OpeningSlot[] => {
  const exception = place.exceptions?.find((candidate) => candidate.date === date);
  if (exception?.closed) {
    return [];
  }
  if (exception?.slots) {
    return exception.slots;
  }
  const day = place.openingHours.find((candidate) => candidate.weekday === isoWeekday(date));
  return day?.slots ?? [];
};

/**
 * ¿Está abierto el lugar en algún momento de la ventana `[startTime, endTime]` del día `date`?
 * Cubre jornada partida (varios tramos), días cerrados (sin tramos) y excepciones por fecha.
 */
export const isOpenDuring = (
  place: Pick<Place, 'openingHours' | 'exceptions'>,
  date: string,
  startTime: string,
  endTime: string,
): boolean => {
  const windowStart = toMinutes(startTime);
  const windowEnd = toMinutes(endTime);

  return slotsFor(place, date).some(
    (slot) => toMinutes(slot.opensAt) < windowEnd && toMinutes(slot.closesAt) > windowStart,
  );
};

/**
 * Comprueba que una visita completa cabe en un único tramo abierto y en la ventana solicitada.
 * La llegada debe ocurrir mientras el lugar está abierto; se permite terminar justo al cierre.
 */
export const canCompleteVisit = (
  place: Pick<Place, 'openingHours' | 'exceptions'>,
  date: string,
  arrivalTime: string,
  durationMinutes: number,
  endTime: string,
): boolean => {
  const arrival = toMinutes(arrivalTime);
  const visitEnd = arrival + durationMinutes;
  const windowEnd = toMinutes(endTime);

  if (durationMinutes < 0 || visitEnd > windowEnd) {
    return false;
  }

  return slotsFor(place, date).some((slot) => {
    const opensAt = toMinutes(slot.opensAt);
    const closesAt = toMinutes(slot.closesAt);

    return arrival >= opensAt && arrival < closesAt && visitEnd <= closesAt;
  });
};
