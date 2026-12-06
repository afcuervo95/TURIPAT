import { logger } from '../common/utils/logger';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { applyCollections } from './apply-collections';
import { collections } from './schema';

const main = async (): Promise<void> => {
  await connectDatabase();
  await applyCollections();
  logger.info(`Esquema aplicado: ${collections.length} colecciones`);
};

main()
  .then(async () => {
    await disconnectDatabase();
    process.exit(0);
  })
  .catch(async (error: unknown) => {
    logger.error('db:setup falló', error);
    await disconnectDatabase().catch(() => undefined);
    process.exit(1);
  });
