import mongoose from 'mongoose';

const db = () => {
  const database = mongoose.connection.db;
  if (!database) {
    throw new Error('Base de pruebas no conectada');
  }
  return database;
};

const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];

/** Inserta una categoría y devuelve su `_id`. Solo para tests. */
export const seedCategory = async (
  overrides: Record<string, unknown> = {},
): Promise<mongoose.Types.ObjectId> => {
  const { insertedId } = await db()
    .collection('categories')
    .insertOne({
      code: `cat-${new mongoose.Types.ObjectId().toHexString().slice(-8)}`,
      name: 'Categoría',
      appliesTo: ['heritage', 'business'],
      sortOrder: 0,
      active: true,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    });
  return insertedId as mongoose.Types.ObjectId;
};

export interface SeedPlaceOptions {
  name?: string;
  latitude?: number;
  longitude?: number;
  categories?: mongoose.Types.ObjectId[];
  status?: 'draft' | 'published' | 'paused' | 'archived';
  averageVisitMinutes?: number;
  openingHours?: unknown[];
  exceptions?: unknown[];
}

/**
 * Inserta un lugar patrimonial publicado, abierto todos los días de 08:00 a 20:00 por
 * defecto, y devuelve su `_id`. Solo para tests.
 */
export const seedPlace = async (
  options: SeedPlaceOptions = {},
): Promise<mongoose.Types.ObjectId> => {
  const categories = options.categories ?? [await seedCategory()];
  const { insertedId } = await db()
    .collection('places')
    .insertOne({
      type: 'heritage',
      name: options.name ?? 'Lugar',
      shortDescription: 'Descripción corta',
      address: { line: 'Calle 1', city: 'Popayán' },
      location: {
        type: 'Point',
        coordinates: [options.longitude ?? -76.6063, options.latitude ?? 2.4419],
      },
      categories,
      openingHours:
        options.openingHours ??
        WEEKDAYS.map((weekday) => ({ weekday, slots: [{ opensAt: '08:00', closesAt: '20:00' }] })),
      ...(options.exceptions !== undefined && { exceptions: options.exceptions }),
      averageVisitMinutes: options.averageVisitMinutes ?? 30,
      ownerId: null,
      qr: null,
      status: options.status ?? 'published',
      publishedAt: new Date(),
      metrics: { averageRating: 0, totalRatings: 0, totalCheckins: 0, popularity: 0 },
      createdById: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  return insertedId as mongoose.Types.ObjectId;
};
