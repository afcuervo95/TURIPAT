import type { RequestHandler } from 'express';
import { z } from 'zod';
import { AppError } from '../errors/app-error';
import { authenticate } from './authenticate';

/**
 * Identifica al usuario **si** manda token; si no manda nada, deja pasar.
 *
 * Es para endpoints que sirven tanto a cuentas como a turistas sin registro
 * (guardar rutas, historial). Con cabecera `Authorization` delega en `authenticate`,
 * así que un token inválido o vencido sigue siendo 401 (no se degrada a anónimo).
 */
export const optionalAuthenticate: RequestHandler = (req, res, next) => {
  if (!req.header('authorization')) {
    next();
    return;
  }
  authenticate(req, res, next);
};

const anonymousIdSchema = z.uuid();

/**
 * Resuelve quién actúa y lo deja en `req.actor`:
 * - con sesión (`req.user`) → cuenta;
 * - sin sesión → turista anónimo, identificado por la cabecera `X-Anonymous-Id`
 *   (UUID del dispositivo, sin datos personales). Si falta o no es UUID → 400.
 *
 * Debe correr después de `optionalAuthenticate`.
 */
export const resolveActor: RequestHandler = (req, _res, next) => {
  if (req.user) {
    req.actor = { kind: 'account', accountId: req.user.accountId };
    next();
    return;
  }

  const parsed = anonymousIdSchema.safeParse(req.header('x-anonymous-id'));
  if (!parsed.success) {
    next(AppError.badRequest('Se requiere sesión o la cabecera X-Anonymous-Id (UUID del dispositivo)'));
    return;
  }

  req.actor = { kind: 'anonymous', anonymousId: parsed.data };
  next();
};
