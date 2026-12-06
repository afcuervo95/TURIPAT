import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  API_PREFIX: z.string().startsWith('/').default('/api/v1'),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:4200')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
  MONGODB_URI: z.string().startsWith('mongodb'),
  /** Redis es opcional: si no está configurado o no responde, los GET siguen usando MongoDB. */
  REDIS_URL: z.string().url().optional(),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET debe tener al menos 32 caracteres'),
  JWT_EXPIRES_IN: z
    .string()
    .regex(/^\d+[smhd]$/, 'Formato esperado: número seguido de s, m, h o d (ej. 1h)')
    .default('1h'),
  MEDIA_DIR: z.string().min(1).default('media'),
  MEDIA_BASE_URL: z.string().url().default('http://localhost:3000/api/v1/media'),
  /** Base pública de la API: es el contenido que codifica el QR del local. */
  API_PUBLIC_URL: z.string().url().default('http://localhost:3000/api/v1'),
  /** Base de la ficha pública de un lugar en el front; el QR redirige a `/<placeId>`. */
  PLACE_PUBLIC_URL: z.string().url().default('http://localhost:4200/place'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  throw new Error(
    `Variables de entorno inválidas: ${JSON.stringify(z.flattenError(parsed.error).fieldErrors)}`,
  );
}

export const env = parsed.data;
