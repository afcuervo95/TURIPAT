import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { applyCollections } from '../../database/apply-collections';

/**
 * Base de datos efímera para los tests de integración.
 *
 * Levanta un Mongo en memoria, conecta mongoose y aplica el esquema real
 * (`$jsonSchema` + índices), así los tests prueban también los validadores,
 * el índice único y el `2dsphere`. **Nunca** se conecta a la base de desarrollo.
 *
 * Uso en un `*.test.ts`:
 * ```ts
 * beforeAll(startTestDatabase);
 * afterAll(stopTestDatabase);
 * beforeEach(clearTestDatabase);
 * ```
 */
let server: MongoMemoryServer | undefined;

export const startTestDatabase = async (): Promise<void> => {
  server = await MongoMemoryServer.create();
  await mongoose.connect(server.getUri('turipat-test'));
  await applyCollections();
};

export const stopTestDatabase = async (): Promise<void> => {
  await mongoose.disconnect();
  await server?.stop();
  server = undefined;
};

/** Vacía todas las colecciones sin tocar validadores ni índices. */
export const clearTestDatabase = async (): Promise<void> => {
  const db = mongoose.connection.db;
  if (!db) {
    return;
  }
  const collections = await db.collections();
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
};
