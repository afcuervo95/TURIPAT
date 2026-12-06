import { z } from 'zod';

const emailSchema = z
  .string()
  .trim()
  .max(254, 'El correo no puede superar 254 caracteres')
  .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'Escribe un correo válido');

/**
 * Contraseña aceptable: 8 caracteres como mínimo, con letra y número (S1).
 * El máximo es 72 porque bcrypt ignora lo que pase de ahí: recortar en silencio
 * haría que dos contraseñas distintas fueran la misma.
 */
const passwordSchema = z
  .string()
  .min(8, 'La contraseña necesita al menos 8 caracteres')
  .max(72, 'La contraseña no puede superar 72 caracteres')
  .regex(/[A-Za-z]/, 'La contraseña necesita al menos una letra')
  .regex(/[0-9]/, 'La contraseña necesita al menos un número');

const nitSchema = z
  .object({
    number: z
      .string()
      .trim()
      .regex(/^[0-9]{6,15}$/, 'El NIT son entre 6 y 15 dígitos, sin puntos ni guiones'),
    checkDigit: z.number().int().min(0).max(9),
  })
  .strict();

const phoneSchema = z
  .string()
  .trim()
  .min(7, 'El teléfono necesita al menos 7 caracteres')
  .max(20, 'El teléfono no puede superar 20 caracteres')
  .regex(/^[0-9+()\s-]+$/, 'El teléfono solo admite números, espacios y + ( ) -');

/** M01 — registro del comercio con NIT (TP-84, S1). */
export const createMerchantSchema = z
  .object({
    // 120 es el tope de `accounts.name`, que se llena con la razón social.
    legalName: z.string().trim().min(1, 'Escribe la razón social').max(120),
    nit: nitSchema,
    // Opcional: el mockup M01 no lo pide. Se guarda solo si viene.
    phone: phoneSchema.optional(),
    contactEmail: emailSchema,
    email: emailSchema,
    password: passwordSchema,
  })
  .strict();

/** TP-87 — registro del turista (S3). */
export const createTouristSchema = z
  .object({
    // 120 es el tope de `accounts.name`. No se acepta `role`: lo pone el servidor.
    name: z.string().trim().min(1, 'Escribe tu nombre').max(120),
    email: emailSchema,
    password: passwordSchema,
  })
  .strict();

/** M02 — login del comerciante (TP-86, S2). */
export const loginSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1, 'Escribe tu contraseña'),
  })
  .strict();

/** Renovación y cierre de sesión: ambos identifican la sesión con el refresh token. */
export const refreshTokenSchema = z
  .object({
    refreshToken: z.string().trim().min(1, 'Falta el refresh token'),
  })
  .strict();

export type CreateMerchantInput = z.infer<typeof createMerchantSchema>;
export type CreateTouristInput = z.infer<typeof createTouristSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
