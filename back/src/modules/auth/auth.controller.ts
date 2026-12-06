import type { RequestHandler } from 'express';
import { sendSuccess } from '../../common/utils/response';
import type { CreateMerchantInput, CreateTouristInput, LoginInput, RefreshTokenInput } from './auth.schema';
import { getAccountProfile, login, logout, refresh, registerMerchant, registerTourist } from './auth.service';

/**
 * Los handlers no atrapan errores a propósito: Express 5 reenvía las promesas
 * rechazadas a `errorHandler`, que ya traduce `AppError` y `ZodError`.
 */

/** M01 — registro del comercio con NIT. */
export const postMerchant: RequestHandler = async (req, res) => {
  const account = await registerMerchant(req.body as CreateMerchantInput);
  sendSuccess(res, account, 201);
};

/** TP-87 — registro del turista. */
export const postTourist: RequestHandler = async (req, res) => {
  const account = await registerTourist(req.body as CreateTouristInput);
  sendSuccess(res, account, 201);
};

/** S6 — perfil de la cuenta autenticada, para que el front elija dashboard o mapa. */
export const getMe: RequestHandler = async (req, res) => {
  const account = await getAccountProfile(req.user!.accountId);
  sendSuccess(res, account);
};

/** M02 — login del comerciante. */
export const postLogin: RequestHandler = async (req, res) => {
  const result = await login(req.body as LoginInput, req.get('user-agent'));
  sendSuccess(res, result);
};

/** Renueva el par de tokens rotando el refresh token. */
export const postRefresh: RequestHandler = async (req, res) => {
  const { refreshToken } = req.body as RefreshTokenInput;
  const tokens = await refresh(refreshToken);
  sendSuccess(res, tokens);
};

/** Cierra la sesión y revoca el refresh token en el servidor. */
export const postLogout: RequestHandler = async (req, res) => {
  const { refreshToken } = req.body as RefreshTokenInput;
  await logout(refreshToken);
  res.status(204).send();
};
