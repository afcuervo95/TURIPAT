import type { mongo } from 'mongoose';
import { deleteCacheKey, getCacheJson, setCacheJson } from '../../common/cache/cache';
import { getCollection, type ObjectId, type Stored } from '../../common/db/collection';
import { AppError } from '../../common/errors/app-error';
import { isDuplicateKeyError } from '../../common/utils/mongo-errors';
import type { Place } from '../places/places.model';
import type { AdminCategoryDto, Category, CategoryDto } from './catalog.model';
import type {
  CreateCategoryInput,
  ListCategoriesQuery,
  UpdateCategoryInput,
} from './catalog.schema';

const categories = () => getCollection<Category>('categories');

const toDto = (category: Stored<Category>): CategoryDto => ({
  id: category._id.toHexString(),
  code: category.code,
  name: category.name,
  description: category.description ?? null,
  icon: category.icon ?? null,
  appliesTo: category.appliesTo,
  sortOrder: category.sortOrder ?? 0,
  active: category.active,
  createdAt: category.createdAt,
  updatedAt: category.updatedAt,
});

const BY_ORDER = { sortOrder: 1, name: 1 } as const;
const ACTIVE_CATEGORIES_CACHE_TTL_SECONDS = 10 * 60;
const ACTIVE_CATEGORIES_CACHE_PREFIX = 'turipat:catalog:active-categories:v1';
const ACTIVE_CATEGORY_FILTERS: Array<ListCategoriesQuery['appliesTo']> = [
  undefined,
  'heritage',
  'business',
];

type CachedCategoryDto = Omit<CategoryDto, 'createdAt' | 'updatedAt'> & {
  createdAt: string;
  updatedAt: string;
};

const activeCategoriesCacheKey = (appliesTo?: ListCategoriesQuery['appliesTo']): string =>
  `${ACTIVE_CATEGORIES_CACHE_PREFIX}:${appliesTo ?? 'all'}`;

const toCachedDto = (category: CategoryDto): CachedCategoryDto => ({
  ...category,
  createdAt: category.createdAt.toISOString(),
  updatedAt: category.updatedAt.toISOString(),
});

const fromCachedDto = (category: CachedCategoryDto): CategoryDto => ({
  ...category,
  createdAt: new Date(category.createdAt),
  updatedAt: new Date(category.updatedAt),
});

/** Borra las variantes públicas conocidas tras cualquier cambio al catálogo. */
const invalidateActiveCategoriesCache = async (): Promise<void> => {
  await Promise.all(
    ACTIVE_CATEGORY_FILTERS.map((appliesTo) => deleteCacheKey(activeCategoriesCacheKey(appliesTo))),
  );
};

/** Lista pública: solo categorías activas, en orden de aparición. */
export const listActiveCategories = async (query: ListCategoriesQuery): Promise<CategoryDto[]> => {
  const cacheKey = activeCategoriesCacheKey(query.appliesTo);
  const cached = await getCacheJson<CachedCategoryDto[]>(cacheKey);
  if (cached !== null) {
    return cached.map(fromCachedDto);
  }

  const filter: mongo.Filter<Stored<Category>> = { active: true };
  if (query.appliesTo) {
    filter.appliesTo = query.appliesTo;
  }
  const found = await categories().find(filter).sort(BY_ORDER).toArray();
  const result = found.map(toDto);

  await setCacheJson(
    cacheKey,
    result.map(toCachedDto),
    ACTIVE_CATEGORIES_CACHE_TTL_SECONDS,
  );
  return result;
};

/**
 * Cuántos lugares usan cada categoría (por id hex). Cuenta los lugares no borrados en cualquier
 * estado (borrador, publicado, pausado o archivado): todos siguen dependiendo de la categoría.
 * Solo lee `places`; nunca escribe fuera de `categories`.
 */
const countPlacesByCategory = async (): Promise<Map<string, number>> => {
  const counts = await getCollection<Place>('places')
    .aggregate<{ _id: ObjectId; count: number }>([
      { $match: { deletedAt: null } },
      { $unwind: '$categories' },
      { $group: { _id: '$categories', count: { $sum: 1 } } },
    ])
    .toArray();
  return new Map(counts.map(({ _id, count }) => [_id.toHexString(), count]));
};

/** Lista del administrador: incluye las desactivadas y cuántos lugares usan cada una. */
export const listAllCategories = async (): Promise<AdminCategoryDto[]> => {
  const [found, counts] = await Promise.all([
    categories().find({}).sort(BY_ORDER).toArray(),
    countPlacesByCategory(),
  ]);
  return found.map((category) => ({
    ...toDto(category),
    placesCount: counts.get(category._id.toHexString()) ?? 0,
  }));
};

const nextSortOrder = async (): Promise<number> => {
  const [last] = await categories()
    .find({ sortOrder: { $exists: true } })
    .sort({ sortOrder: -1 })
    .limit(1)
    .toArray();
  return last?.sortOrder === undefined ? 0 : last.sortOrder + 1;
};

export const createCategory = async (
  input: CreateCategoryInput,
  adminId: ObjectId,
): Promise<CategoryDto> => {
  const now = new Date();
  const document: Category = {
    code: input.code,
    name: input.name,
    appliesTo: input.appliesTo,
    sortOrder: input.sortOrder ?? (await nextSortOrder()),
    active: input.active,
    createdById: adminId,
    createdAt: now,
    updatedAt: now,
    ...(input.description !== undefined && { description: input.description }),
    ...(input.icon !== undefined && { icon: input.icon }),
  };

  try {
    const { insertedId } = await categories().insertOne(document as Stored<Category>);
    const result = toDto({ ...document, _id: insertedId });
    await invalidateActiveCategoriesCache();
    return result;
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw AppError.conflict(`Ya existe una categoría con el código "${input.code}"`);
    }
    throw error;
  }
};

/**
 * Edita una categoría. Desactivarla (`active: false`) no borra nada: los lugares
 * que la usan siguen igual y solo deja de ofrecerse en las listas públicas.
 */
export const updateCategory = async (
  id: ObjectId,
  patch: UpdateCategoryInput,
): Promise<CategoryDto> => {
  const updated = await categories().findOneAndUpdate(
    { _id: id },
    { $set: { ...patch, updatedAt: new Date() } },
    { returnDocument: 'after' },
  );
  if (!updated) {
    throw AppError.notFound('Categoría no encontrada');
  }
  const result = toDto(updated);
  await invalidateActiveCategoriesCache();
  return result;
};
