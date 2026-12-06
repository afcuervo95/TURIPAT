import { parseArgs } from 'node:util';
import { logger } from '../common/utils/logger';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { createTouristSchema } from '../modules/auth/auth.schema';
import { createAdminAccount } from '../modules/auth/auth.service';
import { generatePassword } from '../modules/auth/password';

/**
 * Crea un administrador en la base de `MONGODB_URI`:
 *
 *   npm run admin:create -- --email admin@turipat.co --name "Admin TURIPAT"
 *
 * La contraseña se genera aleatoria (18 caracteres, cumple la política) y se muestra **una sola vez** en la consola.
 * No se acepta por argumento para que no quede en el historial del shell, y nunca se guarda en
 * el repositorio ni en `.env`.
 */
const main = async (): Promise<void> => {
  const { values } = parseArgs({
    options: { email: { type: 'string' }, name: { type: 'string' } },
  });
  const password = generatePassword();

  const input = createTouristSchema.safeParse({
    email: values.email,
    name: values.name ?? 'Administrador',
    password,
  });
  if (!input.success) {
    throw new Error(
      `Datos inválidos: ${input.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')}. ` +
        'Uso: npm run admin:create -- --email <correo> [--name "<nombre>"]',
    );
  }

  await connectDatabase();
  const account = await createAdminAccount(input.data);

  logger.info(`Administrador creado: ${account.email} (id ${account.id})`);
  logger.info(`Contraseña generada (guárdala ahora, no se vuelve a mostrar): ${password}`);
  logger.info(
    'Entra con POST /api/v1/auth/login y usa el accessToken como "Authorization: Bearer <token>".',
  );
};

main()
  .then(async () => {
    await disconnectDatabase();
    process.exit(0);
  })
  .catch(async (error: unknown) => {
    logger.error('admin:create falló', error);
    await disconnectDatabase().catch(() => undefined);
    process.exit(1);
  });
