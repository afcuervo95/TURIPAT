import type { mongo } from 'mongoose';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { CollectionName } from '../../database/schema';
import { applyCollections } from '../../database/apply-collections';

/**
 * Infra de tests con MongoDB (plan-arranque §2.2). Nace con el primer
 * listado para que ningún módulo invente la suya: conecta una **base de tests
 * dedicada**, aplica los validadores e índices del esquema e inserta fixtures.
 *
 * Si existe `TEST_MONGODB_URI`, se conecta a esa base explícita. Si no, levanta una
 * base **efímera en memoria**: así los tests no dependen de tener un servidor
 * instalado y nunca apuntan por accidente a una base real.
 * **Nunca** la base de desarrollo: `resetTestDb` hace `dropDatabase`.
 */
const TEST_URI = process.env.TEST_MONGODB_URI;

let memoryServer: MongoMemoryServer | undefined;

export const connectTestDb = async (): Promise<void> => {
  if (TEST_URI) {
    try {
      await mongoose.connect(TEST_URI, { serverSelectionTimeoutMS: 5000 });
    } catch (error) {
      throw new Error(
        `MongoDB de tests no disponible (${TEST_URI}). Los tests de integración necesitan MongoDB local corriendo. Detalle: ${String(error)}`,
        { cause: error },
      );
    }
    return;
  }

  memoryServer = await MongoMemoryServer.create();
  await mongoose.connect(memoryServer.getUri('turipat-test'));
};

/**
 * Deja la base de tests vacía, con validadores e índices (2dsphere incluido),
 * e inserta los fixtures dados por colección. Los fixtures pasan por el
 * `$jsonSchema` de la colección: si un fixture no vale, el test falla aquí.
 */
export const resetTestDb = async (
  fixtures: Partial<Record<CollectionName, unknown[]>> = {},
): Promise<void> => {
  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('resetTestDb: sin conexión; llamá a connectTestDb() antes.');
  }
  await db.dropDatabase();
  await applyCollections();
  for (const [name, docs] of Object.entries(fixtures)) {
    if (docs && docs.length > 0) {
      await db.collection(name).insertMany(docs as mongo.Document[]);
    }
  }
};

export const closeTestDb = async (): Promise<void> => {
  await mongoose.connection.db?.dropDatabase().catch(() => undefined);
  await mongoose.disconnect();
  await memoryServer?.stop();
  memoryServer = undefined;
};
