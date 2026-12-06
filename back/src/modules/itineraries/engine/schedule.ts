import { fromMinutes, toMinutes } from '../../../common/schemas/time-geo';
import type { ItineraryParameters, ItineraryStop, ItineraryTotals } from '../itineraries.model';
import { haversineMeters } from './geo';

/**
 * Velocidad de caminata usada para estimar traslados (supuesto hasta que exista el
 * motor de rutas reales): 4,5 km/h = 75 m/min.
 */
export const WALKING_SPEED_KMH = 4.5;
const METERS_PER_MINUTE = (WALKING_SPEED_KMH * 1000) / 60;

/** Minutos a pie para `meters`, redondeados hacia arriba (lo comparten el horario y el TSP). */
export const metersToWalkingMinutes = (meters: number): number =>
  Math.ceil(meters / METERS_PER_MINUTE);

/** Parada tal como llega al cálculo: orden y visita ya decididos, tiempos por calcular. */
export type StopToSchedule = Pick<ItineraryStop, 'placeId' | 'name' | 'location'> &
  Partial<Pick<ItineraryStop, 'categoryIds' | 'durationMinutes'>>;

export interface Schedule {
  stops: ItineraryStop[];
  totals: Omit<ItineraryTotals, 'calculatedAt'>;
}

/**
 * Recalcula horarios, tiempos y distancias de una ruta **respetando el orden recibido**.
 *
 * Nunca reordena: el orden manual del turista no se cambia solo (RF-08). La
 * optimización TSP es una acción aparte, que el turista pide explícitamente.
 *
 * - La primera parada parte del origen si existe; si no, no se cuenta traslado.
 * - `arrivalTime` es la hora de llegada; la salida es llegada + tiempo de visita.
 */
export const recalculateStops = (
  stops: StopToSchedule[],
  parameters: Pick<ItineraryParameters, 'startTime' | 'originLocation'>,
): Schedule => {
  let clock = toMinutes(parameters.startTime);
  let previous = parameters.originLocation ?? null;
  let distanceTotal = 0;
  let travelTotal = 0;
  let visitTotal = 0;

  const scheduled = stops.map((stop, index): ItineraryStop => {
    const distanceM = previous ? Math.round(haversineMeters(previous, stop.location)) : 0;
    const travelMinutes = metersToWalkingMinutes(distanceM);
    const durationMinutes = stop.durationMinutes ?? 0;

    clock += travelMinutes;
    const arrivalTime = fromMinutes(clock);
    clock += durationMinutes;

    previous = stop.location;
    distanceTotal += distanceM;
    travelTotal += travelMinutes;
    visitTotal += durationMinutes;

    return {
      sortOrder: index + 1,
      placeId: stop.placeId,
      name: stop.name,
      location: stop.location,
      ...(stop.categoryIds !== undefined && { categoryIds: stop.categoryIds }),
      arrivalTime,
      durationMinutes,
      travelMinutes,
      distanceM,
    };
  });

  return {
    stops: scheduled,
    totals: {
      stops: scheduled.length,
      distanceM: distanceTotal,
      durationMinutes: travelTotal + visitTotal,
      travelMinutes: travelTotal,
    },
  };
};
