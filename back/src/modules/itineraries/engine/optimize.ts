import { fromMinutes, toMinutes } from '../../../common/schemas/time-geo';
import type { GeoPoint, Place } from '../../places/places.model';
import { haversineMeters } from './geo';
import { canCompleteVisit } from './opening-hours';
import { metersToWalkingMinutes } from './schedule';

/** Parada a ordenar: su ubicación, el tiempo de visita y el horario del lugar. */
export interface OptimizableStop {
  location: GeoPoint;
  durationMinutes: number;
  place: Pick<Place, 'openingHours' | 'exceptions'>;
}

export interface OptimizeParameters {
  date: string;
  startTime: string;
  endTime: string;
  originLocation?: GeoPoint | null;
}

/** Cada cuántos nodos explorados se cede el event loop (RNF-02: no bloquear el servidor). */
const NODES_PER_SLICE = 20_000;

const yieldToEventLoop = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

interface Frame {
  /** Índice de la última parada visitada (-1 = todavía en el origen). */
  last: number;
  /** Paradas ya visitadas (bit i = parada i). */
  visited: number;
  /** Minuto del día en que termina la visita de `last` (o la hora de inicio). */
  clock: number;
  distanceM: number;
  travelMinutes: number;
  /** Candidatas a visitar después de `last`, de la más cercana a la más lejana. */
  candidates: number[];
  next: number;
}

/**
 * Camino abierto más corto que visita todas las paradas (Held-Karp). `distance[count]` es la fila
 * del origen (ceros si no hay origen, así que la ruta puede empezar en cualquier parada).
 * Desempata por el menor índice para que el resultado sea determinista.
 */
const shortestOpenPath = (distance: readonly (readonly number[])[], count: number): number[] => {
  const states = 1 << count;
  const cost = Array.from({ length: states }, () => new Array<number>(count).fill(Infinity));
  const parent = Array.from({ length: states }, () => new Array<number>(count).fill(-1));
  const origin = distance[count] as readonly number[];

  for (let stop = 0; stop < count; stop += 1) {
    (cost[1 << stop] as number[])[stop] = origin[stop] as number;
  }
  for (let mask = 1; mask < states; mask += 1) {
    const row = cost[mask] as number[];
    for (let last = 0; last < count; last += 1) {
      const current = row[last] as number;
      if (current === Infinity || (mask & (1 << last)) === 0) continue;
      for (let next = 0; next < count; next += 1) {
        if ((mask & (1 << next)) !== 0) continue;
        const nextMask = mask | (1 << next);
        const candidate = current + ((distance[last] as readonly number[])[next] as number);
        if (candidate < ((cost[nextMask] as number[])[next] as number)) {
          (cost[nextMask] as number[])[next] = candidate;
          (parent[nextMask] as number[])[next] = last;
        }
      }
    }
  }

  const full = states - 1;
  let last = 0;
  for (let stop = 1; stop < count; stop += 1) {
    if (((cost[full] as number[])[stop] as number) < ((cost[full] as number[])[last] as number)) {
      last = stop;
    }
  }
  const path: number[] = [];
  let mask = full;
  while (last !== -1) {
    path.unshift(last);
    const previous = (parent[mask] as number[])[last] as number;
    mask &= ~(1 << last);
    last = previous;
  }
  return path;
};

/**
 * Orden óptimo de visita (TSP de camino abierto, RF-08 y RF-23): minimiza la distancia a pie
 * (y el tiempo de traslado como desempate), con dos condiciones:
 *
 * - Cada visita completa cabe en un tramo abierto del lugar (`canCompleteVisit`).
 * - La ruta termina dentro de la ventana del turista.
 *
 * Parte del origen si la ruta lo tiene; si no, empieza en la parada que resulte mejor. Los
 * tiempos se calculan igual que `recalculateStops`: sin esperas y con traslados redondeados.
 *
 * Primero calcula el camino más corto ignorando horarios (Held-Karp); si los cumple, ese es el
 * óptimo. Si no, hace una búsqueda exacta con poda (viable con un máximo de 10 paradas) que cede
 * el event loop cada `NODES_PER_SLICE` nodos para no bloquear otras peticiones (RNF-02).
 *
 * Devuelve los índices de `stops` en el nuevo orden, o `null` si ningún orden cumple los horarios.
 */
export const optimizeStopOrder = async (
  stops: readonly OptimizableStop[],
  parameters: OptimizeParameters,
): Promise<number[] | null> => {
  const count = stops.length;
  if (count === 0) return [];

  const origin = parameters.originLocation ?? null;
  const startClock = toMinutes(parameters.startTime);

  // Matriz de distancias; la fila `count` es el origen (todo 0 si no hay origen).
  const distance: number[][] = stops.map((from) =>
    stops.map((to) => Math.round(haversineMeters(from.location, to.location))),
  );
  distance.push(stops.map((to) => (origin ? Math.round(haversineMeters(origin, to.location)) : 0)));
  const travel = distance.map((row) => row.map(metersToWalkingMinutes));
  const ORIGIN = count;

  const canVisit = (stop: number, arrival: number): boolean => {
    const { place, durationMinutes } = stops[stop] as OptimizableStop;
    return canCompleteVisit(
      place,
      parameters.date,
      fromMinutes(arrival),
      durationMinutes,
      parameters.endTime,
    );
  };

  /** ¿El orden completo `order` cumple los horarios? (mismo cálculo de tiempos que la búsqueda). */
  const isFeasibleOrder = (order: readonly number[]): boolean => {
    let clock = startClock;
    let from = ORIGIN;
    for (const stop of order) {
      const arrival = clock + ((travel[from] as number[])[stop] as number);
      if (!canVisit(stop, arrival)) return false;
      clock = arrival + (stops[stop] as OptimizableStop).durationMinutes;
      from = stop;
    }
    return true;
  };

  // Paso 1: óptimo exacto solo por distancia (Held-Karp). Si cumple los horarios, es la respuesta:
  // ninguna ruta factible puede recorrer menos. Es el caso común y cuesta ~n²·2ⁿ (≈ 100 000 pasos).
  const shortest = shortestOpenPath(distance, count);
  if (isFeasibleOrder(shortest)) return shortest;

  // Paso 2 (horarios restrictivos): búsqueda exacta con poda que descarta órdenes inviables.
  const candidatesAfter = (last: number, visited: number): number[] => {
    const row = distance[last === -1 ? ORIGIN : last] as number[];
    const open: number[] = [];
    for (let stop = 0; stop < count; stop += 1) {
      if ((visited & (1 << stop)) === 0) open.push(stop);
    }
    return open.sort((a, b) => (row[a] as number) - (row[b] as number) || a - b);
  };

  let best: number[] | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  let bestTravel = Number.POSITIVE_INFINITY;

  const path: number[] = [];
  const stack: Frame[] = [
    {
      last: -1,
      visited: 0,
      clock: startClock,
      distanceM: 0,
      travelMinutes: 0,
      candidates: candidatesAfter(-1, 0),
      next: 0,
    },
  ];
  const full = (1 << count) - 1;
  let nodes = 0;

  while (stack.length > 0) {
    const frame = stack[stack.length - 1] as Frame;

    if (frame.next >= frame.candidates.length) {
      stack.pop();
      path.pop();
      continue;
    }

    const stop = frame.candidates[frame.next] as number;
    frame.next += 1;

    nodes += 1;
    if (nodes % NODES_PER_SLICE === 0) {
      await yieldToEventLoop();
    }

    const from = frame.last === -1 ? ORIGIN : frame.last;
    const legDistance = (distance[from] as number[])[stop] as number;
    const legTravel = (travel[from] as number[])[stop] as number;
    const distanceM = frame.distanceM + legDistance;
    const travelMinutes = frame.travelMinutes + legTravel;

    // Poda: una ruta parcial que ya no mejora a la mejor encontrada no puede llegar a mejorarla.
    if (distanceM > bestDistance || (distanceM === bestDistance && travelMinutes >= bestTravel)) {
      continue;
    }

    const arrival = frame.clock + legTravel;
    if (!canVisit(stop, arrival)) continue;

    const visited = frame.visited | (1 << stop);
    const clock = arrival + (stops[stop] as OptimizableStop).durationMinutes;

    if (visited === full) {
      best = [...path, stop];
      bestDistance = distanceM;
      bestTravel = travelMinutes;
      continue;
    }

    path.push(stop);
    stack.push({
      last: stop,
      visited,
      clock,
      distanceM,
      travelMinutes,
      candidates: candidatesAfter(stop, visited),
      next: 0,
    });
  }

  return best;
};
