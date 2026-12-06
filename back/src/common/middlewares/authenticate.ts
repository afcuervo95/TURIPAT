import type { RequestHandler } from 'express';
import { getCollection } from '../db/collection';
import { AppError } from '../errors/app-error';
import type { AccountRole } from '../types/auth';
import { verifyAccessToken } from '../utils/token';

/** Lo mínimo que la autenticación necesita de `accounts`. */
interface AccountAccess {
  role: AccountRole;
  status: 'pendingVerification' | 'active' | 'suspended';
  deletedAt?: Date | null;
}

const accounts = () => getCollection<AccountAccess>('accounts');

/**
 * Verifica el access token JWT **y** confirma contra `accounts` que la cuenta sigue
 * existiendo, no está borrada ni suspendida, y que su rol actual es el que verá
 * `authorize`.
 *
 * El token se firma con el rol del momento y vive 1 h, así que sin esta consulta un
 * cambio de rol o una suspensión tardarían hasta una hora en surtir efecto. Cuesta una
 * lectura por `_id` (índice primario) por request autenticado: es el precio de que el
 * rol y el estado sean siempre los de la base y no los de un token ya viejo.
 *
 * Debe correr **antes** de `authorize(roles)`: este middleware responde la identidad
 * (401) y `authorize` el permiso (403).
 *
 * Acepta `Authorization: Bearer <token>` y nada más. Sin cabecera, con otro esquema, con
 * un token vencido, mal firmado o de una cuenta que ya no existe, responde 401 con el
 * mismo mensaje: no revela cuál de todas fue.
 */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const header = req.header('authorization');
  if (!header) {
    next(AppError.unauthorized());
    return;
  }

  const [scheme, token, extra] = header.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token || extra !== undefined) {
    next(AppError.unauthorized());
    return;
  }

  const user = (() => {
    try {
      return verifyAccessToken(token);
    } catch {
      return null;
    }
  })();

  if (!user) {
    next(AppError.unauthorized());
    return;
  }

  // Si la base no responde, esto rechaza y Express 5 lo manda al errorHandler: un 503
  // es más honesto que decir "no autorizado" cuando en realidad no se pudo verificar.
  const account = await accounts().findOne({ _id: user.accountId });

  if (!account || account.deletedAt != null) {
    next(AppError.unauthorized());
    return;
  }

  if (account.status === 'suspended') {
    next(AppError.forbidden('La cuenta está suspendida'));
    return;
  }

  // El rol que vale es el de la base, no el que quedó firmado en el token.
  req.user = { ...user, role: account.role };
  next();
};
