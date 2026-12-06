import jwt from 'jsonwebtoken';
import { mongo } from 'mongoose';
import { env } from '../../config/env';
import type { AccountRole, AuthenticatedUser } from '../types/auth';

/**
 * Emisión y verificación del access token JWT.
 *
 * El payload lleva solo lo que `req.user` necesita: cuenta, rol y sesión.
 * Ni el correo, ni el hash, ni datos personales entran en el token.
 *
 * Decisión de diseño (H2.6, revisada en TP-87): el token se valida por firma y
 * expiración, y **además** `authenticate` contrasta la cuenta contra `accounts` en cada
 * request: si la borran, la suspenden o le cambian el rol, el token deja de servir de
 * inmediato. Lo que sigue sin consultarse es `sessions`, así que un logout no invalida
 * el access token hasta que expira (1 h) y la revocación inmediata la resuelve el
 * refresh (H2.3). Ese es el trade-off: una lectura por `_id` por request autenticado a
 * cambio de que el rol y el estado sean siempre los de la base.
 */
export interface AccessTokenPayload {
  /** `_id` de la cuenta autenticada. */
  sub: string;
  role: AccountRole;
  /** `_id` de la sesión que emitió el token. */
  sid: string;
}

const ROLES: readonly AccountRole[] = ['tourist', 'merchant', 'admin'];

/** Firma un access token para la cuenta indicada. Lo usan login y refresh (H2.1–H2.3). */
export const signAccessToken = (user: AuthenticatedUser): string =>
  jwt.sign({ role: user.role, sid: user.sessionId.toHexString() }, env.JWT_SECRET, {
    subject: user.accountId.toHexString(),
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });

/**
 * Verifica firma y expiración y devuelve el usuario de la sesión.
 * Lanza si el token está vencido, mal firmado o con un payload que no cuadra.
 */
export const verifyAccessToken = (token: string): AuthenticatedUser => {
  const decoded = jwt.verify(token, env.JWT_SECRET);

  if (typeof decoded === 'string') {
    throw new Error('Token inválido: payload inesperado');
  }

  const payload = decoded as Partial<AccessTokenPayload>;
  const isObjectId = (value: unknown): value is string =>
    typeof value === 'string' && mongo.ObjectId.isValid(value);

  if (!isObjectId(payload.sub) || !isObjectId(payload.sid)) {
    throw new Error('Token inválido: falta la cuenta o la sesión');
  }
  if (!payload.role || !ROLES.includes(payload.role)) {
    throw new Error('Token inválido: rol desconocido');
  }

  return {
    accountId: new mongo.ObjectId(payload.sub),
    role: payload.role,
    sessionId: new mongo.ObjectId(payload.sid),
  };
};
