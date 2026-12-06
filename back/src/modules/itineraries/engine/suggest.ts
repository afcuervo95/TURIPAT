import type { ObjectId, Stored } from '../../../common/db/collection';
import { toMinutes } from '../../../common/schemas/time-geo';
import { toGeoPoint, toLatLng } from '../../../common/utils/geo';
import type { Place } from '../../places/places.model';
import type {
  CategoryRefDto,
  ItinerarySuggestionOptionDto,
  ItineraryStopDto,
} from '../itineraries.model';
import { MAX_STOPS } from '../itineraries.schema';
import { canCompleteVisit } from './opening-hours';
import { recalculateStops, type Schedule, type StopToSchedule } from './schedule';

export const ROUTES_NOT_GENERATED_MESSAGE = 'No se pudieron generar las dos rutas solicitadas.';

type SuggestionPlace = Pick<
  Stored<Place>,
  | '_id'
  | 'name'
  | 'location'
  | 'categories'
  | 'openingHours'
  | 'exceptions'
  | 'averageVisitMinutes'
  | 'metrics'
>;

export interface SuggestionGenerationParameters {
  date: string;
  startTime: string;
  endTime: string;
  originLocation?: { latitude: number; longitude: number };
}

type Profile = 'distance' | 'popularity';

interface FeasibleCandidate {
  place: SuggestionPlace;
  distanceM: number;
  travelMinutes: number;
}

const compareNumber = (left: number, right: number): number => left - right;

const compareText = (left: string, right: string): number =>
  left === right ? 0 : left < right ? -1 : 1;

const compareStablePlace = (left: SuggestionPlace, right: SuggestionPlace): number =>
  compareText(left.name.toLowerCase(), right.name.toLowerCase()) ||
  compareText(left._id.toHexString(), right._id.toHexString());

const toScheduleStop = (place: SuggestionPlace): StopToSchedule => ({
  placeId: place._id,
  name: place.name,
  location: place.location,
  categoryIds: place.categories,
  durationMinutes: place.averageVisitMinutes,
});

const scheduleRoute = (
  places: SuggestionPlace[],
  parameters: SuggestionGenerationParameters,
): Schedule =>
  recalculateStops(places.map(toScheduleStop), {
    startTime: parameters.startTime,
    ...(parameters.originLocation && {
      originLocation: toGeoPoint(parameters.originLocation),
    }),
  });

const isFeasible = (
  place: SuggestionPlace,
  route: SuggestionPlace[],
  parameters: SuggestionGenerationParameters,
): FeasibleCandidate | null => {
  const schedule = scheduleRoute([...route, place], parameters);
  const scheduledStop = schedule.stops.at(-1);

  if (!scheduledStop?.arrivalTime) {
    return null;
  }

  const routeEnd = toMinutes(parameters.startTime) + schedule.totals.durationMinutes;
  if (routeEnd > toMinutes(parameters.endTime)) {
    return null;
  }

  if (
    !canCompleteVisit(
      place,
      parameters.date,
      scheduledStop.arrivalTime,
      place.averageVisitMinutes,
      parameters.endTime,
    )
  ) {
    return null;
  }

  return {
    place,
    distanceM: scheduledStop.distanceM ?? 0,
    travelMinutes: scheduledStop.travelMinutes ?? 0,
  };
};

const compareFeasible = (
  profile: Profile,
  left: FeasibleCandidate,
  right: FeasibleCandidate,
): number => {
  const distance = compareNumber(left.distanceM, right.distanceM);
  const travel = compareNumber(left.travelMinutes, right.travelMinutes);
  const popularity = compareNumber(left.place.metrics.popularity, right.place.metrics.popularity);

  if (profile === 'distance') {
    return distance || travel || popularity || compareStablePlace(left.place, right.place);
  }

  return popularity || distance || travel || compareStablePlace(left.place, right.place);
};

const buildGreedyRoute = (
  candidates: SuggestionPlace[],
  parameters: SuggestionGenerationParameters,
  profile: Profile,
  excludedIds: ReadonlySet<string> = new Set<string>(),
): SuggestionPlace[] => {
  const route: SuggestionPlace[] = [];
  const selectedIds = new Set<string>();

  while (route.length < MAX_STOPS) {
    const feasible = candidates
      .filter((place) => {
        const id = place._id.toHexString();
        return !selectedIds.has(id) && !excludedIds.has(id);
      })
      .map((place) => isFeasible(place, route, parameters))
      .filter((candidate): candidate is FeasibleCandidate => candidate !== null)
      .sort((left, right) => compareFeasible(profile, left, right));

    const next = feasible[0]?.place;
    if (!next) {
      break;
    }

    route.push(next);
    selectedIds.add(next._id.toHexString());
  }

  return route;
};

const placeSetKey = (places: SuggestionPlace[]): string =>
  places
    .map((place) => place._id.toHexString())
    .sort(compareText)
    .join('|');

/** Nombre de cada categoría por id (hex). Lo carga el service; el motor no consulta la base. */
export type CategoryNames = ReadonlyMap<string, string>;

/** Ids de categoría → `{ id, name }`, en el mismo orden. Omite las que no están en `names`. */
export const toCategoryRefs = (
  ids: readonly ObjectId[] | undefined,
  names: CategoryNames,
): CategoryRefDto[] =>
  (ids ?? []).flatMap((id) => {
    const hex = id.toHexString();
    const name = names.get(hex);
    return name === undefined ? [] : [{ id: hex, name }];
  });

const toStopDto = (
  stop: Schedule['stops'][number],
  names: CategoryNames,
): ItineraryStopDto => ({
  sortOrder: stop.sortOrder,
  placeId: stop.placeId.toHexString(),
  name: stop.name,
  location: toLatLng(stop.location),
  categoryIds: (stop.categoryIds ?? []).map((id) => id.toHexString()),
  categories: toCategoryRefs(stop.categoryIds, names),
  arrivalTime: stop.arrivalTime ?? null,
  durationMinutes: stop.durationMinutes ?? 0,
  travelMinutes: stop.travelMinutes ?? 0,
  distanceM: stop.distanceM ?? 0,
});

const toOption = (
  key: 'A' | 'B',
  places: SuggestionPlace[],
  parameters: SuggestionGenerationParameters,
  names: CategoryNames,
): ItinerarySuggestionOptionDto => {
  const schedule = scheduleRoute(places, parameters);

  return {
    key,
    label: key === 'A' ? 'Ruta cercana' : 'Ruta menos concurrida',
    summary:
      key === 'A'
        ? 'Prioriza el menor recorrido estimado y respeta tu horario.'
        : 'Prioriza lugares con menor popularidad; el recorrido puede ser más largo.',
    quietPlacesCount: places.filter((place) => place.metrics.popularity === 0).length,
    totals: {
      stops: schedule.totals.stops,
      distanceM: schedule.totals.distanceM,
      durationMinutes: schedule.totals.durationMinutes,
      travelMinutes: schedule.totals.travelMinutes ?? 0,
    },
    stops: schedule.stops.map((stop) => toStopDto(stop, names)),
  };
};

/**
 * Construye las dos rutas de forma determinista. A usa distancia incremental; B usa
 * popularidad ascendente y distancia como desempate. Si la ruta B base comparte exactamente
 * las mismas paradas que A, se prueba excluir cada parada de A hasta encontrar una alternativa.
 */
export const generateItineraryOptions = (
  candidates: SuggestionPlace[],
  parameters: SuggestionGenerationParameters,
  names: CategoryNames = new Map(),
): [ItinerarySuggestionOptionDto, ItinerarySuggestionOptionDto] | null => {
  const stableCandidates = [...candidates].sort(compareStablePlace);
  const routeA = buildGreedyRoute(stableCandidates, parameters, 'distance');

  if (routeA.length === 0) {
    return null;
  }

  let routeB = buildGreedyRoute(stableCandidates, parameters, 'popularity');
  if (routeB.length === 0) {
    return null;
  }

  const keyA = placeSetKey(routeA);
  if (placeSetKey(routeB) === keyA) {
    routeB = [];
    for (const place of routeA) {
      const alternative = buildGreedyRoute(
        stableCandidates,
        parameters,
        'popularity',
        new Set([place._id.toHexString()]),
      );
      if (alternative.length > 0 && placeSetKey(alternative) !== keyA) {
        routeB = alternative;
        break;
      }
    }
  }

  if (routeB.length === 0 || placeSetKey(routeB) === keyA) {
    return null;
  }

  return [toOption('A', routeA, parameters, names), toOption('B', routeB, parameters, names)];
};
