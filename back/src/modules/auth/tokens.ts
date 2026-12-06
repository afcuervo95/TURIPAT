import { createHash, randomBytes } from 'node:crypto';

/**
 * Vida del refresh token: 24 h de inactividad (S2).
 * Cada rotación reinicia la ventana, y `expiresAt` tiene además un índice TTL.
 */
export const REFRESH_TTL_MS = 24 * 60 * 60 * 1000;

/**
 * Refresh token opaco: 32 bytes aleatorios en base64url. No es un JWT.
 *
 * Se elige opaco a propósito: se puede revocar en el servidor, y el token de acceso
 * (JWT, 1 h) queda sin estado para no consultar la base en cada request.
 */
export const generateRefreshToken = (): string => randomBytes(32).toString('base64url');

/** SHA-256 en hexadecimal: lo que se persiste en `sessions.tokenHash`, nunca el token en claro. */
export const hashRefreshToken = (token: string): string =>
  createHash('sha256').update(token).digest('hex');

/** Identificador de familia: 16 bytes → 32 hex, dentro del rango 8..64 que exige el esquema. */
export const generateFamilyId = (): string => randomBytes(16).toString('hex');
