import { getCollection, type ObjectId } from '../../common/db/collection';
import { toObjectId } from '../../common/schemas/object-id';
import { logger } from '../../common/utils/logger';
import type { Account } from '../../modules/auth/auth.model';
import { createMerchantSchema } from '../../modules/auth/auth.schema';
import { registerMerchant } from '../../modules/auth/auth.service';
import { computeNitCheckDigit } from '../../modules/auth/nit';
import { generatePassword } from '../../modules/auth/password';
import type { Category } from '../../modules/catalog/catalog.model';
import { createCategorySchema } from '../../modules/catalog/catalog.schema';
import { createCategory } from '../../modules/catalog/catalog.service';
import type { Place } from '../../modules/places/places.model';
import {
  createBusinessPlaceSchema,
  createHeritageSiteSchema,
} from '../../modules/places/places.schema';
import { createHeritageSite, createOwnPlace } from '../../modules/places/places.service';
import { DEMO_BUSINESSES, DEMO_CATEGORIES, DEMO_HERITAGE_SITES, type DemoPlace } from './demo-data';
import { seedDemoActivity } from './demo-activity';

export interface DemoSeedSummary {
  categories: number;
  createdSites: number;
  createdBusinesses: number;
  /** Contraseña de los comercios de prueba; `null` si no se creó ninguna cuenta nueva. */
  merchantPassword: string | null;
}

/**
 * Carga los datos de prueba de la demo (`demo-data.ts`) en la base ya conectada.
 *
 * - Es **idempotente**: lo que ya existe (categoría por `code`, sitio por nombre, comercio por
 *   correo) no se duplica ni se modifica. Se puede correr varias veces.
 * - Todo pasa por los schemas Zod y los services reales: los datos cumplen las mismas reglas
 *   que si se crearan por la API.
 * - Necesita un administrador (autor de categorías y sitios): `npm run admin:create`.
 * - Las cuentas de comercio de prueba comparten una contraseña aleatoria.
 * - Además siembra la actividad de los últimos 7 días de esos comercios (check-ins, promociones,
 *   cupones redimidos, calificación) para el Resumen del panel; ver `demo-activity.ts`.
 */
export const seedDemoData = async (): Promise<DemoSeedSummary> => {
  const admin = await getCollection<Account>('accounts').findOne({
    role: 'admin',
    deletedAt: null,
  });
  if (!admin) {
    throw new Error('No hay ningún administrador. Créalo primero con npm run admin:create');
  }

  const categoryIds = await seedCategories(admin._id);
  const createdSites = await seedHeritageSites(admin._id, categoryIds);
  const businesses = await seedBusinesses(categoryIds);
  await seedDemoActivity();

  return {
    categories: categoryIds.size,
    createdSites,
    createdBusinesses: businesses.created,
    merchantPassword: businesses.password,
  };
};

export const DEMO_MERCHANT_EMAILS = DEMO_BUSINESSES.map((business) => business.merchant.email);

/** Crea las categorías que falten y devuelve `code → id` de todas. */
const seedCategories = async (adminId: ObjectId): Promise<Map<string, string>> => {
  const ids = new Map<string, string>();
  for (const category of DEMO_CATEGORIES) {
    const existing = await getCollection<Category>('categories').findOne({ code: category.code });
    if (existing) {
      ids.set(category.code, existing._id.toHexString());
      continue;
    }
    const created = await createCategory(createCategorySchema.parse(category), adminId);
    ids.set(category.code, created.id);
    logger.info(`Categoría creada: ${category.name}`);
  }
  return ids;
};

const placeInput = (place: DemoPlace, categoryIds: Map<string, string>) => ({
  name: place.name,
  shortDescription: place.shortDescription,
  culturalDescription: place.culturalDescription,
  address: place.address,
  location: place.location,
  categoryIds: place.categoryCodes.map((code) => {
    const id = categoryIds.get(code);
    if (!id) throw new Error(`La categoría ${code} no existe en los datos de prueba`);
    return id;
  }),
  openingHours: place.openingHours,
  averageVisitMinutes: place.averageVisitMinutes,
});

/** Popularidad de prueba (0–1) para que la ruta «menos concurrida» se distinga de la cercana. */
const setPopularity = (id: string, popularity: number) =>
  getCollection<Place>('places').updateOne(
    { _id: toObjectId(id) },
    { $set: { 'metrics.popularity': popularity, 'metrics.updatedAt': new Date() } },
  );

const seedHeritageSites = async (
  adminId: ObjectId,
  categoryIds: Map<string, string>,
): Promise<number> => {
  let created = 0;
  for (const site of DEMO_HERITAGE_SITES) {
    const existing = await getCollection<Place>('places').findOne({
      type: 'heritage',
      name: site.name,
      deletedAt: null,
    });
    if (existing) continue;

    const input = createHeritageSiteSchema.parse({
      ...placeInput(site, categoryIds),
      status: 'published',
    });
    const dto = await createHeritageSite(input, adminId);
    await setPopularity(dto.id, site.popularity);
    created += 1;
    logger.info(`Sitio patrimonial publicado: ${site.name}`);
  }
  return created;
};

const seedBusinesses = async (
  categoryIds: Map<string, string>,
): Promise<{ created: number; password: string | null }> => {
  const password = generatePassword();
  let createdAccounts = 0;
  let created = 0;

  for (const business of DEMO_BUSINESSES) {
    const { merchant } = business;
    let account = await getCollection<Account>('accounts').findOne({ email: merchant.email });
    if (!account) {
      const dto = await registerMerchant(
        createMerchantSchema.parse({
          legalName: merchant.legalName,
          nit: { number: merchant.nitNumber, checkDigit: computeNitCheckDigit(merchant.nitNumber) },
          contactEmail: merchant.email,
          email: merchant.email,
          password,
        }),
      );
      account = await getCollection<Account>('accounts').findOne({ _id: toObjectId(dto.id) });
      createdAccounts += 1;
      logger.info(`Comercio de prueba creado: ${merchant.email}`);
    }
    if (!account) throw new Error(`No se pudo leer la cuenta ${merchant.email}`);

    const ownPlace = await getCollection<Place>('places').findOne({
      ownerId: account._id,
      deletedAt: null,
    });
    if (ownPlace) continue;

    const dto = await createOwnPlace(
      createBusinessPlaceSchema.parse(placeInput(business, categoryIds)),
      account._id,
    );
    await setPopularity(dto.id, business.popularity);
    created += 1;
    logger.info(`Negocio publicado: ${business.name}`);
  }

  return { created, password: createdAccounts > 0 ? password : null };
};
