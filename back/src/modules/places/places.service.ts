import { randomUUID } from 'node:crypto';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join, resolve, sep } from 'node:path';
import type { mongo } from 'mongoose';
import { cacheStore, type CacheStore } from '../../common/cache/cache';
import { qrRedirectCacheKey, QR_REDIRECT_TTL_SECONDS } from '../../common/cache/keys';
import { getCollection, type ObjectId, type Stored } from '../../common/db/collection';
import { AppError } from '../../common/errors/app-error';
import { buildPage, type Page, type PaginationQuery } from '../../common/schemas/pagination';
import { toObjectId } from '../../common/schemas/object-id';
import { toGeoPoint, toLatLng } from '../../common/utils/geo';
import { env } from '../../config/env';
import type { Category } from '../catalog/catalog.model';
import { activateMerchantAccount } from '../auth/auth.service';
import type {
  HeritageSiteDto,
  MerchantPlaceDto,
  Place,
  PlaceCategoryRef,
  PlaceListItem,
  PlacePublicDetailDto,
  PlaceStatus,
  PlaceType,
} from './places.model';
import { buildPlaceShortCode } from './place-code';
import { detectImageFormat } from './photo-file';
import { buildQrPosterPdf, renderQrPng } from './qr-render';
import {
  DEFAULT_RADIUS_M,
  type CreateBusinessPlaceInput,
  type CreateHeritageSiteInput,
  type DeletePlacePhotoInput,
  type ListHeritageSitesQuery,
  type ListPlacesQuery,
  type ReorderPlacePhotosInput,
  type UpdateBusinessPlaceInput,
  type UpdateHeritageSiteInput,
} from './places.schema';

const places = () => getCollection<Place>('places');

/**
 * Lo único que ve el público y lo único que entra en rutas: lugares publicados y no
 * borrados. Un sitio despublicado deja de cumplirlo pero conserva su documento
 * (check-ins y métricas futuras).
 */
export const PUBLISHED_FILTER = { status: 'published', deletedAt: null } as const;

const HERITAGE_FILTER = { type: 'heritage', deletedAt: null } as const;

const toDto = (place: Stored<Place>): HeritageSiteDto => ({
  id: place._id.toHexString(),
  type: 'heritage',
  name: place.name,
  shortDescription: place.shortDescription,
  culturalDescription: place.culturalDescription ?? null,
  address: place.address,
  location: toLatLng(place.location),
  categoryIds: place.categories.map((id) => id.toHexString()),
  photos: place.photos ?? [],
  openingHours: place.openingHours,
  exceptions: place.exceptions ?? [],
  averageVisitMinutes: place.averageVisitMinutes,
  contact: place.contact ?? null,
  status: place.status,
  publishedAt: place.publishedAt ?? null,
  createdAt: place.createdAt,
  updatedAt: place.updatedAt,
});

/**
 * Las categorías de un lugar deben existir, estar activas y aplicar a su tipo.
 * `categories` es de `catalog`: aquí solo se lee.
 */
const CATEGORY_KIND_LABEL: Record<PlaceType, string> = {
  heritage: 'sitios patrimoniales',
  business: 'negocios',
};
const assertCategories = async (ids: string[], kind: PlaceType): Promise<ObjectId[]> => {
  const unique = [...new Set(ids)].map(toObjectId);
  const found = await getCollection<Category>('categories')
    .find({ _id: { $in: unique } })
    .toArray();

  const invalid = unique.filter((id) => {
    const category = found.find((candidate) => candidate._id.equals(id));
    return !category || !category.active || !category.appliesTo.includes(kind);
  });

  if (invalid.length > 0) {
    throw AppError.badRequest(
      `Las categorías deben existir, estar activas y aplicar a ${CATEGORY_KIND_LABEL[kind]}`,
      { categoryIds: invalid.map((id) => id.toHexString()) },
    );
  }
  return unique;
};

export const createHeritageSite = async (
  input: CreateHeritageSiteInput,
  adminId: ObjectId,
): Promise<HeritageSiteDto> => {
  const categories = await assertCategories(input.categoryIds, 'heritage');
  const now = new Date();

  // Sin claves `undefined`: el driver las guardaría como null y el validador las rechazaría.
  const document: Place = {
    type: 'heritage',
    name: input.name,
    shortDescription: input.shortDescription,
    address: input.address,
    location: toGeoPoint(input.location),
    categories,
    openingHours: input.openingHours,
    averageVisitMinutes: input.averageVisitMinutes,
    // El validador exige que un sitio patrimonial no tenga dueño ni QR.
    ownerId: null,
    qr: null,
    status: input.status,
    publishedAt: input.status === 'published' ? now : null,
    metrics: { averageRating: 0, totalRatings: 0, totalCheckins: 0, popularity: 0 },
    createdById: adminId,
    createdAt: now,
    updatedAt: now,
    ...(input.culturalDescription !== undefined && { culturalDescription: input.culturalDescription }),
    ...(input.photos !== undefined && { photos: input.photos }),
    ...(input.exceptions !== undefined && { exceptions: input.exceptions }),
    ...(input.contact !== undefined && { contact: input.contact }),
  };

  const { insertedId } = await places().insertOne(document as Stored<Place>);
  return toDto({ ...document, _id: insertedId });
};

export const listHeritageSites = async (
  query: ListHeritageSitesQuery,
  pagination: PaginationQuery,
): Promise<Page<HeritageSiteDto>> => {
  const filter: mongo.Filter<Stored<Place>> = { ...HERITAGE_FILTER };
  if (query.status) {
    filter.status = query.status;
  }

  const [items, total] = await Promise.all([
    places()
      .find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((pagination.page - 1) * pagination.limit)
      .limit(pagination.limit)
      .toArray(),
    places().countDocuments(filter),
  ]);
  return buildPage(items.map(toDto), total, pagination);
};

const findHeritageSite = async (id: ObjectId): Promise<Stored<Place>> => {
  const place = await places().findOne({ _id: id, ...HERITAGE_FILTER });
  if (!place) {
    throw AppError.notFound('Sitio patrimonial no encontrado');
  }
  return place;
};

export const getHeritageSite = async (id: ObjectId): Promise<HeritageSiteDto> =>
  toDto(await findHeritageSite(id));

export const updateHeritageSite = async (
  id: ObjectId,
  patch: UpdateHeritageSiteInput,
): Promise<HeritageSiteDto> => {
  await findHeritageSite(id);

  const { categoryIds, location, ...rest } = patch;
  const changes: Partial<Place> = { ...rest, updatedAt: new Date() };
  if (categoryIds) {
    changes.categories = await assertCategories(categoryIds, 'heritage');
  }
  if (location) {
    changes.location = toGeoPoint(location);
  }

  const updated = await places().findOneAndUpdate(
    { _id: id, ...HERITAGE_FILTER },
    { $set: changes },
    { returnDocument: 'after' },
  );
  if (!updated) {
    throw AppError.notFound('Sitio patrimonial no encontrado');
  }
  return toDto(updated);
};

const changeStatus = async (id: ObjectId, status: PlaceStatus): Promise<HeritageSiteDto> => {
  const current = await findHeritageSite(id);
  if (current.status === status) {
    return toDto(current);
  }

  const now = new Date();
  const updated = await places().findOneAndUpdate(
    { _id: id, ...HERITAGE_FILTER },
    {
      $set: {
        status,
        updatedAt: now,
        ...(status === 'published' && { publishedAt: now }),
      },
    },
    { returnDocument: 'after' },
  );
  if (!updated) {
    throw AppError.notFound('Sitio patrimonial no encontrado');
  }
  return toDto(updated);
};

export const publishHeritageSite = (id: ObjectId) => changeStatus(id, 'published');

/**
 * Despublicar = `archived`: el sitio desaparece de búsquedas y rutas pero conserva su
 * documento (y con él los check-ins y métricas que dependan de él). Se revierte con publish.
 */
export const unpublishHeritageSite = (id: ObjectId) => changeStatus(id, 'archived');

/**
 * Elimina un sitio patrimonial. Es un borrado lógico: se marca `deletedAt` y el sitio sale de
 * la lista del admin, de búsquedas y de rutas (`PUBLISHED_FILTER` y `HERITAGE_FILTER` exigen
 * `deletedAt: null`). El documento se conserva para no romper check-ins ni métricas.
 * Las fotos quedan en disco: el borrado no es destructivo.
 */
export const deleteHeritageSite = async (id: ObjectId): Promise<void> => {
  const now = new Date();
  const { matchedCount } = await places().updateOne(
    { _id: id, ...HERITAGE_FILTER },
    { $set: { deletedAt: now, updatedAt: now } },
  );
  if (matchedCount === 0) {
    throw AppError.notFound('Sitio patrimonial no encontrado');
  }
};

/**
 * Un comercio tiene un solo local: el panel lo llama "Mi negocio", en singular.
 * Este filtro es además la regla de propiedad: solo el dueño lo lee y lo edita.
 */
const ownerFilter = (accountId: ObjectId) => ({ ownerId: accountId, deletedAt: null });

/**
 * DTO del local propio. Es asíncrono porque `shortCode` («ID del local» de M05) toma el
 * prefijo del nombre de la primera categoría, que hay que leer del catálogo.
 */
const toMerchantDto = async (place: Stored<Place>): Promise<MerchantPlaceDto> => ({
  id: place._id.toHexString(),
  shortCode: buildPlaceShortCode(
    place._id.toHexString(),
    (await resolveCategoryNames(place.categories.slice(0, 1)))[0]?.name ?? null,
  ),
  type: 'business',
  name: place.name,
  shortDescription: place.shortDescription,
  culturalDescription: place.culturalDescription ?? null,
  address: place.address,
  location: toLatLng(place.location),
  categoryIds: place.categories.map((id) => id.toHexString()),
  photos: place.photos ?? [],
  openingHours: place.openingHours,
  exceptions: place.exceptions ?? [],
  averageVisitMinutes: place.averageVisitMinutes,
  contact: place.contact ?? null,
  status: place.status,
  publishedAt: place.publishedAt ?? null,
  qr: place.qr ? { token: place.qr.token, active: place.qr.active ?? true } : null,
  createdAt: place.createdAt,
  updatedAt: place.updatedAt,
});

/**
 * Alta del local por el propio comerciante.
 *
 * El dueño sale de la sesión, nunca del cuerpo de la petición. El local nace en `draft`
 * y con su token de QR: el validador exige dueño y QR para `type: 'business'`, y así
 * M05 puede generar la imagen sin migrar datos después.
 */
export const createOwnPlace = async (
  input: CreateBusinessPlaceInput,
  accountId: ObjectId,
): Promise<MerchantPlaceDto> => {
  if (await places().findOne(ownerFilter(accountId))) {
    throw AppError.conflict('Ya tienes un local registrado');
  }

  const categories = await assertCategories(input.categoryIds, 'business');
  const now = new Date();

  // Sin claves `undefined`: el driver las guardaría como null y el validador las rechazaría.
  const document: Place = {
    type: 'business',
    name: input.name,
    shortDescription: input.shortDescription,
    address: input.address,
    location: toGeoPoint(input.location),
    categories,
    openingHours: input.openingHours,
    averageVisitMinutes: input.averageVisitMinutes,
    ownerId: accountId,
    qr: { token: randomUUID(), version: 1, generatedAt: now, active: true },
    // El alta publica el local: si naciera en borrador quedaría ahí para siempre y no
    // aparecería en la ficha pública ni entraría en las rutas (S4).
    status: 'published',
    publishedAt: now,
    metrics: { averageRating: 0, totalRatings: 0, totalCheckins: 0, popularity: 0 },
    createdById: accountId,
    createdAt: now,
    updatedAt: now,
    ...(input.culturalDescription !== undefined && {
      culturalDescription: input.culturalDescription,
    }),
    ...(input.photos !== undefined && { photos: input.photos }),
    ...(input.exceptions !== undefined && { exceptions: input.exceptions }),
    ...(input.contact !== undefined && { contact: input.contact }),
  };

  const { insertedId } = await places().insertOne(document as Stored<Place>);
  // S1: al publicar su primer lugar, la cuenta deja de estar "pendiente de verificar".
  await activateMerchantAccount(accountId);
  return toMerchantDto({ ...document, _id: insertedId });
};

/** El local del comerciante autenticado. 404 si todavía no registró ninguno. */
export const getOwnPlace = async (accountId: ObjectId): Promise<MerchantPlaceDto> => {
  const place = await places().findOne(ownerFilter(accountId));
  if (!place) {
    throw AppError.notFound('Todavía no tienes un local registrado');
  }
  return toMerchantDto(place);
};

/** Campos del listado público (contrato §5.2, primera rebanada). */
const listProjection = { _id: 1, type: 1, name: 1 };

/** Forma del `$facet` del pipeline de listado. */
interface ListFacet {
  items: Stored<PlaceListItem>[];
  total: { count: number }[];
}

/**
 * Lista pública de lugares (RF-22, T01 «Cerca de ti»): nombre, tipo y distancia.
 *
 * Con `near`: `$geoNear` sobre el índice `place_location_2dsphere`, ordenada por
 * distancia ascendente, con `distanceM` redondeado a metros enteros.
 * Sin `near`: ordenada por popularidad descendente (el orden por defecto que fija
 * el contrato para el listado sin ubicación).
 *
 * Solo entran lugares publicados y no borrados (`PUBLISHED_FILTER`): la app del
 * turista funciona sin conceder ubicación (T02), por eso `near` es opcional.
 */
export const listPlaces = async (
  input: ListPlacesQuery,
): Promise<Page<Stored<PlaceListItem>>> => {
  const collection = getCollection<PlaceListItem>('places');
  const radiusM = input.radiusM ?? DEFAULT_RADIUS_M;

  const pipeline: mongo.Document[] = [];
  if (input.near) {
    pipeline.push({
      $geoNear: {
        near: { type: 'Point', coordinates: [input.near.lng, input.near.lat] },
        distanceField: 'distanceM',
        maxDistance: radiusM,
        query: { ...PUBLISHED_FILTER },
        spherical: true,
      },
    });
  } else {
    pipeline.push({ $match: PUBLISHED_FILTER });
    pipeline.push({ $sort: { 'metrics.popularity': -1, name: 1 } });
  }

  pipeline.push({
    $facet: {
      items: [
        { $skip: (input.page - 1) * input.limit },
        { $limit: input.limit },
        {
          $project: input.near
            ? { ...listProjection, distanceM: { $round: ['$distanceM', 0] } }
            : listProjection,
        },
      ],
      total: [{ $count: 'count' }],
    },
  });

  const [result] = await collection.aggregate<ListFacet>(pipeline).toArray();

  return buildPage(result?.items ?? [], result?.total[0]?.count ?? 0, {
    page: input.page,
    limit: input.limit,
  });
};

/**
 * Nombres de las categorías de un lugar para la ficha pública (contrato §5.3).
 *
 * El catálogo no borra, solo desactiva (contrato §4): una categoría `active: false`
 * conserva su nombre y sigue apareciendo en la ficha. Una referencia a una categoría
 * que ya no existe se omite: no hay nombre que devolver.
 */
const resolveCategoryNames = async (ids: ObjectId[]): Promise<PlaceCategoryRef[]> => {
  if (ids.length === 0) {
    return [];
  }
  const found = await getCollection<Category>('categories')
    .find({ _id: { $in: ids } })
    .toArray();
  const names = new Map(
    found.map((category) => [category._id.toHexString(), category.name] as const),
  );

  return ids.flatMap((id): PlaceCategoryRef[] => {
    const name = names.get(id.toHexString());
    return name === undefined ? [] : [{ id: id.toHexString(), name }];
  });
};

/** Ficha pública de un lugar (§5.3, primera rebanada): solo los campos de esta rebanada. */
const toDetailDto = (
  place: Stored<Place>,
  categories: PlaceCategoryRef[],
): PlacePublicDetailDto => ({
  _id: place._id.toHexString(),
  type: place.type,
  name: place.name,
  categories,
  address: place.address,
  openingHours: place.openingHours,
  exceptions: place.exceptions ?? [],
  rating: { average: place.metrics.averageRating, total: place.metrics.totalRatings },
});

/**
 * Ficha pública de un lugar (contrato §5.3, primera rebanada; mockup 10 · T07).
 *
 * Solo lugares publicados y no borrados: cualquier otro estado responde 404 sin
 * revelar que el documento existe (contrato §1.1). La posición del visitante y la
 * distancia no forman parte de esta rebanada: el request se queda en `:id`.
 */
export const getPlacePublic = async (id: ObjectId): Promise<PlacePublicDetailDto> => {
  const place = await places().findOne({ _id: id, ...PUBLISHED_FILTER });
  if (!place) {
    throw AppError.notFound('Lugar no encontrado');
  }
  return toDetailDto(place, await resolveCategoryNames(place.categories));
};

/**
 * Edición del local propio (mockups 23/24/36: "Guardar cambios").
 *
 * El filtro por dueño es la regla de propiedad: si el local es de otra cuenta, la
 * actualización no encuentra documento y responde 404, sin revelar que existe.
 * `updatedAt` se mueve acá, así la ficha pública ve el cambio de inmediato.
 */
export const updateOwnPlace = async (
  accountId: ObjectId,
  patch: UpdateBusinessPlaceInput,
): Promise<MerchantPlaceDto> => {
  const { categoryIds, location, ...rest } = patch;
  const changes: Partial<Place> = { ...rest, updatedAt: new Date() };

  if (categoryIds) {
    changes.categories = await assertCategories(categoryIds, 'business');
  }
  if (location) {
    changes.location = toGeoPoint(location);
  }

  const updated = await places().findOneAndUpdate(
    ownerFilter(accountId),
    { $set: changes },
    { returnDocument: 'after' },
  );
  if (!updated) {
    throw AppError.notFound('Todavía no tienes un local registrado');
  }
  return toMerchantDto(updated);
};

const MAX_PHOTOS = 8;

const photosDir = (): string => resolve(env.MEDIA_DIR, 'photos');

/**
 * Guarda el buffer en disco y devuelve la URL absoluta que el cliente verá.
 * La extensión sale de la firma del archivo, nunca de lo que envió el cliente.
 */
const persistPhoto = (placeId: string, buffer: Buffer): string => {
  const format = detectImageFormat(buffer);
  if (!format) {
    throw AppError.badRequest('El archivo no es una imagen válida (JPEG, PNG o WEBP)');
  }
  const filename = `${placeId}-${randomUUID()}.${format}`;
  const dir = photosDir();
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, filename), buffer);
  return `${env.MEDIA_BASE_URL}/photos/${filename}`;
};

/**
 * Borra del disco la foto apuntada por su URL, solo si vive bajo el directorio de
 * medios. Una URL externa (o ajena a este servidor) no toca el sistema de archivos.
 */
const removePhotoFile = (url: string): void => {
  const prefix = `${env.MEDIA_BASE_URL}/photos/`;
  if (!url.startsWith(prefix)) {
    return;
  }
  const filename = basename(url.slice(prefix.length));
  if (!filename || filename === '.' || filename === '..') {
    return;
  }
  const dir = photosDir();
  const filePath = resolve(dir, filename);
  if (!filePath.startsWith(dir + sep)) {
    return;
  }
  try {
    rmSync(filePath, { force: true });
  } catch {
    // La base es la fuente de verdad: si el archivo ya no está, no hay nada que borrar.
  }
};

/**
 * Lugar sobre el que operan las fotos: el filtro que lo identifica (y que es además la regla
 * de acceso) y el mensaje del 404. Lo comparten el local del comercio y los sitios del admin.
 */
interface PhotoTarget {
  filter: mongo.Filter<Stored<Place>>;
  notFoundMessage: string;
}

const ownPlaceTarget = (accountId: ObjectId): PhotoTarget => ({
  filter: ownerFilter(accountId),
  notFoundMessage: 'Todavía no tienes un local registrado',
});

const heritageTarget = (id: ObjectId): PhotoTarget => ({
  filter: { _id: id, ...HERITAGE_FILTER },
  notFoundMessage: 'Sitio patrimonial no encontrado',
});

const findPhotoTarget = async (target: PhotoTarget): Promise<Stored<Place>> => {
  const current = await places().findOne(target.filter);
  if (!current) {
    throw AppError.notFound(target.notFoundMessage);
  }
  return current;
};

const savePhotos = async (
  target: PhotoTarget,
  photos: NonNullable<Place['photos']>,
): Promise<Stored<Place>> => {
  const updated = await places().findOneAndUpdate(
    target.filter,
    { $set: { photos, updatedAt: new Date() } },
    { returnDocument: 'after' },
  );
  if (!updated) {
    throw AppError.notFound(target.notFoundMessage);
  }
  return updated;
};

/**
 * Añade una foto. El peso de 5 MB ya se validó en el borde (multer); acá se comprueban la
 * firma de imagen y el tope de 8 fotos.
 */
const addPhoto = async (target: PhotoTarget, buffer: Buffer): Promise<Stored<Place>> => {
  const current = await findPhotoTarget(target);
  const photos = current.photos ?? [];
  if (photos.length >= MAX_PHOTOS) {
    throw AppError.conflict(`El lugar ya tiene el máximo de ${MAX_PHOTOS} fotos`);
  }

  const url = persistPhoto(current._id.toHexString(), buffer);
  return savePhotos(target, [...photos, { url, sortOrder: photos.length }]);
};

/**
 * Quita una foto por su URL y renumera `sortOrder` 0..n-1. Una URL que no está entre las
 * fotos del lugar es un 404. El archivo se borra solo si vive bajo el directorio de medios.
 */
const removePhoto = async (
  target: PhotoTarget,
  input: DeletePlacePhotoInput,
): Promise<Stored<Place>> => {
  const current = await findPhotoTarget(target);
  const photos = current.photos ?? [];
  if (!photos.some((photo) => photo.url === input.url)) {
    throw AppError.notFound('Foto no encontrada');
  }

  const remaining = photos
    .filter((photo) => photo.url !== input.url)
    .map((photo, index) => ({ ...photo, sortOrder: index }));
  const updated = await savePhotos(target, remaining);

  removePhotoFile(input.url);
  return updated;
};

/**
 * Reordena las fotos siguiendo el array de URLs. Exige exactamente el conjunto actual
 * (mismo tamaño, sin duplicados, todas presentes): cualquier diferencia es un 400 y no
 * toca el documento.
 */
const reorderPhotos = async (
  target: PhotoTarget,
  input: ReorderPlacePhotosInput,
): Promise<Stored<Place>> => {
  const current = await findPhotoTarget(target);
  const photos = current.photos ?? [];
  const currentUrls = new Set(photos.map((photo) => photo.url));
  const requested = new Set(input.urls);
  const sameSet =
    input.urls.length === photos.length &&
    requested.size === input.urls.length &&
    input.urls.every((url) => currentUrls.has(url));

  if (!sameSet) {
    throw AppError.badRequest('Las URLs deben coincidir exactamente con las fotos actuales');
  }

  const byUrl = new Map(photos.map((photo) => [photo.url, photo] as const));
  const reordered = input.urls.map((url, index) => {
    const photo = byUrl.get(url);
    if (!photo) {
      // No debería pasar: `sameSet` ya garantizó que toda URL existe.
      throw AppError.badRequest('Las URLs deben coincidir exactamente con las fotos actuales');
    }
    return { ...photo, sortOrder: index };
  });
  return savePhotos(target, reordered);
};

// Fotos del local del comerciante (`/merchant/place/photos`).

export const addOwnPlacePhoto = async (
  accountId: ObjectId,
  buffer: Buffer,
): Promise<MerchantPlaceDto> => toMerchantDto(await addPhoto(ownPlaceTarget(accountId), buffer));

export const removeOwnPlacePhoto = async (
  accountId: ObjectId,
  input: DeletePlacePhotoInput,
): Promise<MerchantPlaceDto> =>
  toMerchantDto(await removePhoto(ownPlaceTarget(accountId), input));

export const reorderOwnPlacePhotos = async (
  accountId: ObjectId,
  input: ReorderPlacePhotosInput,
): Promise<MerchantPlaceDto> =>
  toMerchantDto(await reorderPhotos(ownPlaceTarget(accountId), input));

// Fotos de los sitios patrimoniales del admin (`/admin/heritage-sites/:id/photos`).

export const addHeritageSitePhoto = async (id: ObjectId, buffer: Buffer): Promise<HeritageSiteDto> =>
  toDto(await addPhoto(heritageTarget(id), buffer));

export const removeHeritageSitePhoto = async (
  id: ObjectId,
  input: DeletePlacePhotoInput,
): Promise<HeritageSiteDto> => toDto(await removePhoto(heritageTarget(id), input));

export const reorderHeritageSitePhotos = async (
  id: ObjectId,
  input: ReorderPlacePhotosInput,
): Promise<HeritageSiteDto> => toDto(await reorderPhotos(heritageTarget(id), input));

/** Contenido estable del QR: la URL pública de la API con el token opaco. */
const qrContent = (token: string): string => `${env.API_PUBLIC_URL}/q/${token}`;

/**
 * Resuelve el token de un QR a la ficha pública del local.
 *
 * El destino sale siempre de `PLACE_PUBLIC_URL`, nunca del `Host` ni de ningún dato
 * del cliente (no hay open redirect). Solo redirigen locales publicados, no borrados
 * y con el QR activo; cualquier otra cosa es un 404. La entrada de caché dura a lo
 * sumo `QR_REDIRECT_TTL_SECONDS`: despublicar o borrar un local puede tardar hasta
 * ese plazo en dejar de resolver, porque regenerar el QR es la única invalidación.
 */
export const resolveQrRedirect = async (
  token: string,
  cache: CacheStore = cacheStore,
): Promise<string> => {
  const cacheKey = qrRedirectCacheKey(token);
  const cachedId = await cache.getJson<string>(cacheKey);
  if (cachedId !== null) {
    return `${env.PLACE_PUBLIC_URL}/${cachedId}`;
  }

  const place = await places().findOne({ 'qr.token': token });
  if (
    !place ||
    place.qr?.active === false ||
    place.status !== 'published' ||
    place.deletedAt != null
  ) {
    throw AppError.notFound('Código QR no encontrado');
  }

  const placeId = place._id.toHexString();
  await cache.setJson(cacheKey, placeId, QR_REDIRECT_TTL_SECONDS);
  return `${env.PLACE_PUBLIC_URL}/${placeId}`;
};

/** El local propio del comercio, o 404 si todavía no registró ninguno. */
const findOwnPlace = async (accountId: ObjectId): Promise<Stored<Place>> => {
  const place = await places().findOne(ownerFilter(accountId));
  if (!place) {
    throw AppError.notFound('Todavía no tienes un local registrado');
  }
  return place;
};

/** El QR del local propio; 404 defensivo si el documento no lo tiene (todo negocio lo tiene). */
const requireOwnQr = (place: Stored<Place>): NonNullable<Place['qr']> => {
  if (!place.qr) {
    throw AppError.notFound('El local no tiene código QR');
  }
  return place.qr;
};

export const buildOwnPlaceQrPng = async (
  accountId: ObjectId,
): Promise<{ buffer: Buffer; placeId: string }> => {
  const place = await findOwnPlace(accountId);
  const qr = requireOwnQr(place);
  return {
    buffer: await renderQrPng(qrContent(qr.token)),
    placeId: place._id.toHexString(),
  };
};

export const buildOwnPlaceQrPoster = async (
  accountId: ObjectId,
): Promise<{ buffer: Buffer; placeId: string }> => {
  const place = await findOwnPlace(accountId);
  const qr = requireOwnQr(place);
  const qrBuffer = await renderQrPng(qrContent(qr.token));
  const buffer = await buildQrPosterPdf(
    qrBuffer,
    place.name,
    place.address.line,
    place.address.city,
  );
  // Deja constancia de que el comercio descargó el cartel: alimenta «Primeros pasos» (M03).
  await places().updateOne({ _id: place._id }, { $set: { 'qr.printedAt': new Date() } });
  return { buffer, placeId: place._id.toHexString() };
};

/**
 * Única forma en que cambia el QR: emite un token nuevo, sube la versión, refresca
 * `generatedAt` y lo mantiene activo. El token anterior deja de responder.
 */
export const regenerateOwnPlaceQr = async (
  accountId: ObjectId,
  cache: CacheStore = cacheStore,
): Promise<MerchantPlaceDto> => {
  const place = await findOwnPlace(accountId);
  const qr = requireOwnQr(place);

  const now = new Date();
  const updated = await places().findOneAndUpdate(
    // Compare-and-set sobre el token leído: si otra petición regeneró primero, esta no
    // encuentra la fila y no devuelve un token que ya nadie va a poder usar.
    { ...ownerFilter(accountId), 'qr.token': qr.token },
    {
      $set: {
        'qr.token': randomUUID(),
        'qr.version': (qr.version ?? 1) + 1,
        'qr.generatedAt': now,
        'qr.active': true,
        updatedAt: now,
      },
      // Con un token nuevo el cartel impreso ya no sirve: hay que volver a imprimirlo.
      $unset: { 'qr.printedAt': '' },
    },
    { returnDocument: 'after' },
  );
  if (!updated) {
    throw AppError.conflict('El QR ya fue regenerado por otra petición');
  }

  // El token anterior deja de resolver: se invalida su entrada de caché. El token nuevo
  // no se cachea acá (solo entra al resolverlo, que valida que esté publicado).
  await cache.deleteKey(qrRedirectCacheKey(qr.token));

  return toMerchantDto(updated);
};
