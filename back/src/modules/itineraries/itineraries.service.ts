import type { mongo } from 'mongoose';
import { getCollection, type ObjectId, type Stored } from '../../common/db/collection';
import { AppError } from '../../common/errors/app-error';
import { toObjectId } from '../../common/schemas/object-id';
import { buildPage, type Page, type PaginationQuery } from '../../common/schemas/pagination';
import { toMinutes } from '../../common/schemas/time-geo';
import type { Actor } from '../../common/types/auth';
import { toGeoPoint, toLatLng } from '../../common/utils/geo';
import { isDuplicateKeyError } from '../../common/utils/mongo-errors';
import type { Category } from '../catalog/catalog.model';
import type { Place } from '../places/places.model';
import { PUBLISHED_FILTER } from '../places/places.service';
import { getTodayInBogota } from './engine/business-date';
import { haversineMeters } from './engine/geo';
import { isOpenDuring } from './engine/opening-hours';
import { optimizeStopOrder } from './engine/optimize';
import { recalculateStops, type StopToSchedule } from './engine/schedule';
import {
  generateItineraryOptions,
  ROUTES_NOT_GENERATED_MESSAGE,
  toCategoryRefs,
  type CategoryNames,
} from './engine/suggest';
import type {
  Itinerary,
  ItineraryDto,
  ItineraryParameters,
  ItinerarySuggestionDto,
  ItineraryStop,
  ItinerarySummaryDto,
} from './itineraries.model';
import type {
  ReorderStopsInput,
  SaveItineraryInput,
  SuggestItineraryInput,
} from './itineraries.schema';

const itineraries = () => getCollection<Itinerary>('itineraries');

/** Nombres de las categorías `ids` en una sola consulta (incluye las inactivas). */
const loadCategoryNames = async (ids: readonly ObjectId[]): Promise<CategoryNames> => {
  const unique = [...new Map(ids.map((id) => [id.toHexString(), id])).values()];
  if (unique.length === 0) return new Map();
  const found = await getCollection<Category>('categories')
    .find({ _id: { $in: unique } })
    .project<{ _id: ObjectId; name: string }>({ name: 1 })
    .toArray();
  return new Map(found.map((category) => [category._id.toHexString(), category.name]));
};

export const toDto = (itinerary: Stored<Itinerary>, names: CategoryNames = new Map()): ItineraryDto => {
  const { parameters } = itinerary;
  return {
    id: itinerary._id.toHexString(),
    clientId: itinerary.clientId,
    title: itinerary.title ?? null,
    status: itinerary.status,
    parameters: {
      timezone: parameters.timezone ?? null,
      date: parameters.date,
      startTime: parameters.startTime,
      endTime: parameters.endTime,
      durationMinutes: parameters.durationMinutes,
      interests: (parameters.interests ?? []).map((id) => id.toHexString()),
      originLocation: parameters.originLocation ? toLatLng(parameters.originLocation) : null,
      maxRadiusM: parameters.maxRadiusM ?? null,
    },
    stops: itinerary.stops.map((stop) => ({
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
    })),
    totals: itinerary.totals,
    optimizedByTsp: itinerary.optimizedByTsp ?? false,
    optimizedAt: itinerary.optimizedAt ?? null,
    savedAt: itinerary.savedAt ?? null,
    createdAt: itinerary.createdAt,
    updatedAt: itinerary.updatedAt,
  };
};

/** DTO de la ruta con el nombre de las categorías de cada parada. */
const present = async (itinerary: Stored<Itinerary>): Promise<ItineraryDto> =>
  toDto(
    itinerary,
    await loadCategoryNames(itinerary.stops.flatMap((stop) => stop.categoryIds ?? [])),
  );

/** Filtro que limita una consulta a las rutas del actor: cada quien ve solo las suyas. */
export const ownedBy = (actor: Actor): mongo.Filter<Stored<Itinerary>> =>
  actor.kind === 'account'
    ? { ownerId: actor.accountId, deletedAt: null }
    : { anonymousId: actor.anonymousId, deletedAt: null };

const isOwner = (actor: Actor, itinerary: Itinerary): boolean =>
  actor.kind === 'account'
    ? Boolean(itinerary.ownerId?.equals(actor.accountId))
    : itinerary.anonymousId === actor.anonymousId;

const notFound = () => AppError.notFound('Ruta no encontrada');

/** Ruta del actor o 404: no se distingue "no existe" de "es de otra persona". */
export const findOwnedItinerary = async (actor: Actor, id: ObjectId): Promise<Stored<Itinerary>> => {
  const itinerary = await itineraries().findOne({ _id: id, ...ownedBy(actor) });
  if (!itinerary) {
    throw notFound();
  }
  return itinerary;
};

/**
 * Carga los lugares de la ruta en el orden pedido. Todos deben existir y estar publicados
 * (un sitio despublicado desaparece de las rutas). Nombre, ubicación, categorías y tiempo
 * de visita salen del lugar, nunca del cliente.
 */
const loadStops = async (placeIds: ObjectId[]): Promise<StopToSchedule[]> => {
  const found = await getCollection<Place>('places')
    .find({ _id: { $in: placeIds }, ...PUBLISHED_FILTER })
    .toArray();
  const byId = new Map(found.map((place) => [place._id.toHexString(), place]));

  const missing = placeIds.filter((id) => !byId.has(id.toHexString()));
  if (missing.length > 0) {
    throw AppError.conflict(
      `Hay lugares que no existen o no están publicados: ${missing.map((id) => id.toHexString()).join(', ')}`,
    );
  }

  return placeIds.map((id) => {
    const place = byId.get(id.toHexString()) as Stored<Place>;
    return {
      placeId: place._id,
      name: place.name,
      location: place.location,
      categoryIds: place.categories,
      durationMinutes: place.averageVisitMinutes,
    };
  });
};

const buildParameters = (input: SaveItineraryInput['parameters']): ItineraryParameters => ({
  timezone: 'America/Bogota',
  date: input.date,
  startTime: input.startTime,
  endTime: input.endTime,
  durationMinutes: toMinutes(input.endTime) - toMinutes(input.startTime),
  ...(input.interests !== undefined && { interests: input.interests.map(toObjectId) }),
  ...(input.originLocation !== undefined && { originLocation: toGeoPoint(input.originLocation) }),
  ...(input.maxRadiusM !== undefined && { maxRadiusM: input.maxRadiusM }),
});

const normalizeCity = (city: string): string =>
  city
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase();

/**
 * Calcula las dos opciones para T04 sin requerir identidad ni escribir en `itineraries`.
 * Sin origen se limita a Pereira; con origen se consideran todos los candidatos publicados
 * de las categorías pedidas y el motor prioriza por distancia desde ese punto.
 */
export const suggestItineraries = async (
  input: SuggestItineraryInput,
): Promise<ItinerarySuggestionDto> => {
  const date = getTodayInBogota();
  const categoryIds = input.parameters.interests.map(toObjectId);
  const activeCategories = await getCollection<Category>('categories')
    .find({ _id: { $in: categoryIds }, active: true })
    .project({ _id: 1 })
    .toArray();

  if (activeCategories.length !== categoryIds.length) {
    throw AppError.badRequest('Todos los intereses deben corresponder a categorías activas');
  }

  const publishedCandidates = await getCollection<Place>('places')
    .find({ ...PUBLISHED_FILTER, categories: { $in: categoryIds } })
    .sort({ _id: 1 })
    .toArray();
  const candidates = input.parameters.originLocation
    ? publishedCandidates
    : publishedCandidates.filter((place) => normalizeCity(place.address.city) === 'pereira');
  const names = await loadCategoryNames(candidates.flatMap((place) => place.categories));
  const options = generateItineraryOptions(
    candidates,
    {
      date,
      startTime: input.parameters.startTime,
      endTime: input.parameters.endTime,
      ...(input.parameters.originLocation && {
        originLocation: input.parameters.originLocation,
      }),
    },
    names,
  );

  if (!options) {
    throw AppError.unprocessableEntity('ROUTES_NOT_GENERATED', ROUTES_NOT_GENERATED_MESSAGE);
  }

  return {
    parameters: {
      date,
      startTime: input.parameters.startTime,
      endTime: input.parameters.endTime,
      interests: categoryIds.map((id) => id.toHexString()),
      ...(input.parameters.originLocation && {
        originLocation: input.parameters.originLocation,
      }),
    },
    options,
  };
};

export interface SaveResult {
  itinerary: ItineraryDto;
  created: boolean;
}

/**
 * Guarda la ruta (con o sin cuenta). Es un upsert por `clientId`: guardar dos veces la
 * misma ruta la actualiza, no la duplica. Si el `clientId` ya es de otra persona → 404.
 */
export const saveItinerary = async (
  actor: Actor,
  input: SaveItineraryInput,
): Promise<SaveResult> => {
  const toSchedule = await loadStops(input.stops.map((stop) => toObjectId(stop.placeId)));
  const parameters = buildParameters(input.parameters);
  const { stops, totals } = recalculateStops(toSchedule, parameters);
  const now = new Date();
  const calculatedTotals = { ...totals, calculatedAt: now };

  const update = async (existing: Stored<Itinerary>): Promise<SaveResult> => {
    // Una ruta borrada no revive al reenviar su `clientId`: el cliente debe usar uno nuevo.
    if (!isOwner(actor, existing) || existing.deletedAt) {
      throw notFound();
    }
    const updated = await itineraries().findOneAndUpdate(
      { _id: existing._id },
      {
        $set: {
          ...(input.title !== undefined && { title: input.title }),
          parameters,
          stops,
          totals: calculatedTotals,
          status: 'saved',
          savedAt: now,
          updatedAt: now,
        },
      },
      { returnDocument: 'after' },
    );
    if (!updated) {
      throw notFound();
    }
    return { itinerary: await present(updated), created: false };
  };

  const existing = await itineraries().findOne({ clientId: input.clientId });
  if (existing) {
    return update(existing);
  }

  const document: Itinerary = {
    clientId: input.clientId,
    title: input.title ?? null,
    ownerId: actor.kind === 'account' ? actor.accountId : null,
    anonymousId: actor.kind === 'anonymous' ? actor.anonymousId : null,
    origin: actor.kind === 'account' ? 'account' : 'anonymous',
    status: 'saved',
    parameters,
    stops,
    totals: calculatedTotals,
    optimizedByTsp: false,
    savedAt: now,
    createdAt: now,
    updatedAt: now,
  };

  try {
    const { insertedId } = await itineraries().insertOne(document as Stored<Itinerary>);
    return { itinerary: await present({ ...document, _id: insertedId }), created: true };
  } catch (error) {
    if (!isDuplicateKeyError(error)) {
      throw error;
    }
    // Carrera: otra petición guardó el mismo clientId entre la lectura y la inserción.
    const raced = await itineraries().findOne({ clientId: input.clientId });
    if (!raced) {
      throw error;
    }
    return update(raced);
  }
};

/**
 * Recalcula tiempos/distancias de `ordered` (respetando su orden) y lo guarda.
 * Lo comparten reordenar, quitar parada, reemplazar y optimizar.
 *
 * Cualquier edición manual deja la ruta como no optimizada (`optimizedByTsp: false`): el orden
 * ya no es el que calculó el TSP. Solo `optimizeItinerary` la marca como optimizada.
 */
export const saveSchedule = async (
  itinerary: Stored<Itinerary>,
  ordered: ItineraryStop[],
  optimized = false,
): Promise<ItineraryDto> => {
  const { stops, totals } = recalculateStops(ordered, itinerary.parameters);
  const now = new Date();

  const updated = await itineraries().findOneAndUpdate(
    { _id: itinerary._id },
    {
      $set: {
        stops,
        totals: { ...totals, calculatedAt: now },
        optimizedByTsp: optimized,
        optimizedAt: optimized ? now : null,
        updatedAt: now,
      },
    },
    { returnDocument: 'after' },
  );
  if (!updated) {
    throw notFound();
  }
  return present(updated);
};

/**
 * Ruta completa del actor para montarla en el mapa: paradas en orden (`sortOrder`) con
 * coordenadas y categorías, hora de llegada, traslado y distancia desde la parada anterior,
 * y los totales (visitas + traslados).
 */
export const getItinerary = async (actor: Actor, id: ObjectId): Promise<ItineraryDto> =>
  present(await findOwnedItinerary(actor, id));

/**
 * «Optimizar ruta» (RF-08/23). Reordena las paradas guardadas con el TSP (`engine/optimize.ts`):
 * menor distancia a pie, con cada visita dentro del horario del lugar y de la ventana del plan.
 * Solo corre cuando el turista lo pide; reordenar a mano nunca re-optimiza.
 *
 * Si ningún orden cumple los horarios responde 409 y la ruta no cambia.
 */
export const optimizeItinerary = async (actor: Actor, id: ObjectId): Promise<ItineraryDto> => {
  const itinerary = await findOwnedItinerary(actor, id);
  const placeIds = itinerary.stops.map((stop) => stop.placeId);

  const places = await getCollection<Place>('places')
    .find({ _id: { $in: placeIds }, ...PUBLISHED_FILTER })
    .project<Pick<Stored<Place>, '_id' | 'openingHours' | 'exceptions'>>({
      openingHours: 1,
      exceptions: 1,
    })
    .toArray();
  const byId = new Map(places.map((place) => [place._id.toHexString(), place]));
  const missing = placeIds.filter((placeId) => !byId.has(placeId.toHexString()));
  if (missing.length > 0) {
    throw AppError.conflict(
      'No se puede optimizar: hay paradas que ya no están publicadas. Quítalas o reemplázalas.',
    );
  }

  const { date, startTime, endTime, originLocation } = itinerary.parameters;
  const order = await optimizeStopOrder(
    itinerary.stops.map((stop) => ({
      location: stop.location,
      durationMinutes: stop.durationMinutes ?? 0,
      place: byId.get(stop.placeId.toHexString()) as Pick<Place, 'openingHours' | 'exceptions'>,
    })),
    { date, startTime, endTime, originLocation: originLocation ?? null },
  );
  if (!order) {
    throw AppError.conflict(
      'No hay un orden en que todas las paradas estén abiertas dentro de tu horario. La ruta no cambió.',
    );
  }

  return saveSchedule(
    itinerary,
    order.map((index) => itinerary.stops[index] as ItineraryStop),
    true,
  );
};

/** Enlaces para abrir la navegación paso a paso hacia una parada en una app externa (RF-11). */
export interface StopDirections {
  placeId: string;
  name: string;
  /** Coordenadas exactas del lugar. */
  destination: { latitude: number; longitude: number };
  /** Parada anterior de la ruta (o el origen del plan); `null` en la primera sin origen. */
  previous: { latitude: number; longitude: number } | null;
  links: { googleMaps: string; waze: string; appleMaps: string };
}

/**
 * «Cómo llegar» (RF-11). Devuelve las coordenadas exactas de la parada y los enlaces de Google
 * Maps, Waze y Apple Maps a pie. Los enlaces no fijan el punto de partida: la app usa la
 * ubicación actual del teléfono, que el back nunca recibe (Ley 1581).
 */
export const stopDirections = async (
  actor: Actor,
  id: ObjectId,
  placeId: ObjectId,
): Promise<StopDirections> => {
  const itinerary = await findOwnedItinerary(actor, id);
  const stop = findStop(itinerary, placeId);
  const index = itinerary.stops.indexOf(stop);
  const previousPoint =
    index > 0 ? itinerary.stops[index - 1]?.location : itinerary.parameters.originLocation;

  const destination = toLatLng(stop.location);
  const coordinates = `${destination.latitude},${destination.longitude}`;

  return {
    placeId: stop.placeId.toHexString(),
    name: stop.name,
    destination,
    previous: previousPoint ? toLatLng(previousPoint) : null,
    links: {
      googleMaps: `https://www.google.com/maps/dir/?api=1&destination=${coordinates}&travelmode=walking`,
      waze: `https://waze.com/ul?ll=${coordinates}&navigate=yes`,
      appleMaps: `https://maps.apple.com/?daddr=${coordinates}&dirflg=w`,
    },
  };
};

/**
 * Elimina una ruta del actor (T12). Es un borrado lógico: se marca `deletedAt` y deja de
 * aparecer en el historial y en el detalle, pero el documento se conserva.
 */
export const deleteItinerary = async (actor: Actor, id: ObjectId): Promise<void> => {
  const itinerary = await findOwnedItinerary(actor, id);
  const now = new Date();
  const { matchedCount } = await itineraries().updateOne(
    { _id: itinerary._id, deletedAt: null },
    { $set: { deletedAt: now, updatedAt: now } },
  );
  if (matchedCount === 0) {
    throw notFound();
  }
};

/**
 * Historial: rutas guardadas del actor, las más recientes primero, paginadas.
 * Cada quien ve solo las suyas (por cuenta o por dispositivo anónimo).
 */
export const listItineraries = async (
  actor: Actor,
  pagination: PaginationQuery,
): Promise<Page<ItinerarySummaryDto>> => {
  const filter: mongo.Filter<Stored<Itinerary>> = { ...ownedBy(actor), status: 'saved' };

  const [items, total] = await Promise.all([
    itineraries()
      .find(filter)
      .sort({ savedAt: -1, _id: -1 })
      .skip((pagination.page - 1) * pagination.limit)
      .limit(pagination.limit)
      .toArray(),
    itineraries().countDocuments(filter),
  ]);

  return buildPage(
    items.map(
      (itinerary): ItinerarySummaryDto => ({
        id: itinerary._id.toHexString(),
        clientId: itinerary.clientId,
        title: itinerary.title ?? null,
        date: itinerary.parameters.date,
        startTime: itinerary.parameters.startTime,
        endTime: itinerary.parameters.endTime,
        stops: itinerary.totals.stops,
        durationMinutes: itinerary.totals.durationMinutes,
        distanceM: itinerary.totals.distanceM,
        savedAt: itinerary.savedAt ?? null,
      }),
    ),
    total,
    pagination,
  );
};

/**
 * Guarda el orden manual elegido y recalcula horarios, tiempos y distancias.
 * Nunca re-optimiza (RF-08); la ruta queda como no optimizada.
 */
export const reorderStops = async (
  actor: Actor,
  id: ObjectId,
  input: ReorderStopsInput,
): Promise<ItineraryDto> => {
  const itinerary = await findOwnedItinerary(actor, id);

  const current = new Map(itinerary.stops.map((stop) => [stop.placeId.toHexString(), stop]));
  const requested = input.placeIds;
  const isPermutation =
    requested.length === current.size && requested.every((placeId) => current.has(placeId));
  if (!isPermutation) {
    throw AppError.badRequest(
      'placeIds debe contener exactamente las paradas actuales de la ruta, en el nuevo orden',
      { expected: [...current.keys()] },
    );
  }

  const ordered = requested.map((placeId) => current.get(placeId) as ItineraryStop);
  return saveSchedule(itinerary, ordered);
};

// ── TP-95: quitar parada y sugerir reemplazo ─────────────────────────────────────────

const DEFAULT_REPLACEMENT_RADIUS_M = 3000;
const MAX_REPLACEMENT_CANDIDATES = 5;

export interface ReplacementCandidate {
  placeId: string;
  name: string;
  location: { latitude: number; longitude: number };
  categoryIds: string[];
  averageVisitMinutes: number;
  /** Distancia a la parada que se reemplaza. */
  distanceM: number;
}

export interface ReplacementSuggestions {
  candidates: ReplacementCandidate[];
  message?: string;
}

const findStop = (itinerary: Itinerary, placeId: ObjectId): ItineraryStop => {
  const stop = itinerary.stops.find((candidate) => candidate.placeId.equals(placeId));
  if (!stop) {
    throw AppError.notFound('La ruta no tiene esa parada');
  }
  return stop;
};

/**
 * Por qué `candidate` NO sirve como reemplazo de `stop`, o `null` si sirve. Un reemplazo debe
 * ser un lugar publicado, similar (comparte categoría), cercano, abierto en la ventana del plan
 * y que todavía no esté en la ruta.
 */
const replacementProblem = (
  itinerary: Itinerary,
  stop: ItineraryStop,
  candidate: Stored<Place>,
): string | null => {
  if (candidate.status !== 'published' || candidate.deletedAt) {
    return 'el lugar no está publicado';
  }
  if (itinerary.stops.some((existing) => existing.placeId.equals(candidate._id))) {
    return 'el lugar ya está en la ruta';
  }
  const stopCategories = stop.categoryIds ?? [];
  if (!candidate.categories.some((id) => stopCategories.some((other) => other.equals(id)))) {
    return 'el lugar no es similar (no comparte categoría)';
  }
  const radius = itinerary.parameters.maxRadiusM ?? DEFAULT_REPLACEMENT_RADIUS_M;
  if (haversineMeters(stop.location, candidate.location) > radius) {
    return 'el lugar queda demasiado lejos';
  }
  const { date, startTime, endTime } = itinerary.parameters;
  if (!isOpenDuring(candidate, date, startTime, endTime)) {
    return 'el lugar está cerrado en la ventana del plan';
  }
  return null;
};

/** Quita una parada y recalcula duración y distancia (la ruta puede quedar vacía). */
export const removeStop = async (
  actor: Actor,
  id: ObjectId,
  placeId: ObjectId,
): Promise<ItineraryDto> => {
  const itinerary = await findOwnedItinerary(actor, id);
  findStop(itinerary, placeId);

  const remaining = itinerary.stops.filter((stop) => !stop.placeId.equals(placeId));
  return saveSchedule(itinerary, remaining);
};

/**
 * Propone reemplazos para una parada: lugares similares (categoría), cercanos y abiertos en
 * la ventana del plan. No modifica la ruta. Sin candidatos devuelve lista vacía y un mensaje.
 */
export const suggestReplacements = async (
  actor: Actor,
  id: ObjectId,
  placeId: ObjectId,
): Promise<ReplacementSuggestions> => {
  const itinerary = await findOwnedItinerary(actor, id);
  const stop = findStop(itinerary, placeId);
  const radius = itinerary.parameters.maxRadiusM ?? DEFAULT_REPLACEMENT_RADIUS_M;

  const nearby = (stop.categoryIds ?? []).length
    ? await getCollection<Place>('places')
        .aggregate<Stored<Place> & { distanceM: number }>([
          {
            $geoNear: {
              near: stop.location,
              distanceField: 'distanceM',
              maxDistance: radius,
              spherical: true,
              query: {
                ...PUBLISHED_FILTER,
                categories: { $in: stop.categoryIds },
                _id: { $nin: itinerary.stops.map((existing) => existing.placeId) },
              },
            },
          },
          { $limit: 50 },
        ])
        .toArray()
    : [];

  const candidates = nearby
    .filter((candidate) => replacementProblem(itinerary, stop, candidate) === null)
    .slice(0, MAX_REPLACEMENT_CANDIDATES)
    .map(
      (candidate): ReplacementCandidate => ({
        placeId: candidate._id.toHexString(),
        name: candidate.name,
        location: toLatLng(candidate.location),
        categoryIds: candidate.categories.map((category) => category.toHexString()),
        averageVisitMinutes: candidate.averageVisitMinutes,
        distanceM: Math.round(candidate.distanceM),
      }),
    );

  return candidates.length > 0
    ? { candidates }
    : {
        candidates: [],
        message:
          'No hay un lugar similar, cercano y abierto en tu horario para reemplazar esta parada. La ruta no cambió.',
      };
};

/** Sustituye una parada por otra en la misma posición, revalidando las reglas del reemplazo. */
export const replaceStop = async (
  actor: Actor,
  id: ObjectId,
  placeId: ObjectId,
  newPlaceId: ObjectId,
): Promise<ItineraryDto> => {
  const itinerary = await findOwnedItinerary(actor, id);
  const stop = findStop(itinerary, placeId);

  const candidate = await getCollection<Place>('places').findOne({ _id: newPlaceId });
  const problem = candidate
    ? replacementProblem(itinerary, stop, candidate)
    : 'el lugar no existe';
  if (problem || !candidate) {
    throw AppError.conflict(`No se puede reemplazar: ${problem}`);
  }

  const replacement: ItineraryStop = {
    sortOrder: stop.sortOrder,
    placeId: candidate._id,
    name: candidate.name,
    location: candidate.location,
    categoryIds: candidate.categories,
    durationMinutes: candidate.averageVisitMinutes,
  };
  const ordered = itinerary.stops.map((existing) =>
    existing.placeId.equals(placeId) ? replacement : existing,
  );
  return saveSchedule(itinerary, ordered);
};
