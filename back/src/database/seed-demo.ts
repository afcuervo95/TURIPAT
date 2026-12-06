import { logger } from '../common/utils/logger';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { DEMO_MERCHANT_EMAILS, seedDemoData } from './seed/seed-demo-data';

/**
 * Carga los datos de prueba de la demo en la base de `MONGODB_URI` (detalle en
 * `seed/seed-demo-data.ts` y los datos en `seed/demo-data.ts`):
 *
 *   npm run db:seed:demo
 *
 * Idempotente. La contraseña de los comercios de prueba se muestra una sola vez, cuando se crean.
 */
const main = async (): Promise<void> => {
  await connectDatabase();
  const summary = await seedDemoData();

  logger.info(
    `Datos de prueba listos: ${summary.categories} categorías, ` +
      `${summary.createdSites} sitios nuevos, ${summary.createdBusinesses} negocios nuevos`,
  );
  if (summary.merchantPassword) {
    logger.info(
      `Comercios de prueba (${DEMO_MERCHANT_EMAILS.join(', ')}). ` +
        `Contraseña compartida, guárdala ahora: ${summary.merchantPassword}`,
    );
  }
};

main()
  .then(async () => {
    await disconnectDatabase();
    process.exit(0);
  })
  .catch(async (error: unknown) => {
    logger.error('db:seed:demo falló', error);
    await disconnectDatabase().catch(() => undefined);
    process.exit(1);
  });
