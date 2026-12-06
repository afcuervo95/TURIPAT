import { Router } from 'express';
import { authenticate } from '../../common/middlewares/authenticate';
import { validate } from '../../common/middlewares/validate';
import { getMe, postLogin, postLogout, postMerchant, postRefresh, postTourist } from './auth.controller';
import {
  createMerchantSchema,
  createTouristSchema,
  loginSchema,
  refreshTokenSchema,
} from './auth.schema';

export const authRouter = Router();

/**
 * @openapi
 * /auth/merchants:
 *   post:
 *     tags: [Auth]
 *     summary: Registra un comercio con su NIT (M01)
 *     description: Valida el dígito de verificación con el módulo 11. La cuenta nace en `pendingVerification`.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [legalName, nit, contactEmail, email, password]
 *             properties:
 *               legalName: { type: string, maxLength: 120 }
 *               nit:
 *                 type: object
 *                 required: [number, checkDigit]
 *                 properties:
 *                   number: { type: string, example: '890903938' }
 *                   checkDigit: { type: integer, example: 8 }
 *               phone: { type: string, maxLength: 20, description: Opcional }
 *               contactEmail: { type: string, format: email }
 *               email: { type: string, format: email }
 *               password: { type: string, format: password, minLength: 8 }
 *     responses:
 *       '201': { description: "Comercio creado; `data` es la cuenta sin contraseña ni hash" }
 *       '400': { description: Datos inválidos, o NIT cuyo dígito no corresponde }
 *       '409': { description: NIT o correo ya registrado }
 */
authRouter.post('/auth/merchants', validate({ body: createMerchantSchema }), postMerchant);

/**
 * @openapi
 * /auth/tourists:
 *   post:
 *     tags: [Auth]
 *     summary: Registra un turista (TP-87)
 *     description: El rol lo pone el servidor. La cuenta nace `active` y queda lista para el login compartido.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, email, password]
 *             properties:
 *               name: { type: string, maxLength: 120 }
 *               email: { type: string, format: email }
 *               password: { type: string, format: password, minLength: 8 }
 *     responses:
 *       '201': { description: "Turista creado; `data` es la cuenta sin contraseña ni hash" }
 *       '400': { description: Datos inválidos }
 *       '409': { description: Correo ya registrado }
 */
authRouter.post('/auth/tourists', validate({ body: createTouristSchema }), postTourist);

/**
 * @openapi
 * /auth/me:
 *   get:
 *     tags: [Auth]
 *     summary: Perfil de la cuenta autenticada (TP-87)
 *     description: El rol y el estado salen de la base en cada petición, no de los claims del token.
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       '200': { description: "Cuenta autenticada, sin contraseña ni hash" }
 *       '401': { description: Falta el token o no es válido }
 *       '403': { description: La cuenta está suspendida }
 */
authRouter.get('/auth/me', authenticate, getMe);

/**
 * @openapi
 * /auth/login:
 *   post:
 *     tags: [Auth]
 *     summary: Login del comerciante (M02)
 *     description: Solo cuentas de comercio. Correo inexistente y clave equivocada responden igual.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [email, password]
 *             properties:
 *               email: { type: string, format: email }
 *               password: { type: string, format: password }
 *     responses:
 *       '200': { description: "Par de tokens: acceso de 1 h y refresh de 24 h de inactividad" }
 *       '401': { description: Credenciales inválidas }
 *       '403': { description: La cuenta no es de comercio }
 */
authRouter.post('/auth/login', validate({ body: loginSchema }), postLogin);

/**
 * @openapi
 * /auth/refresh:
 *   post:
 *     tags: [Auth]
 *     summary: Renueva el par de tokens rotando el refresh
 *     description: El token anterior deja de servir; una sesión revocada o vencida responde 401.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken: { type: string }
 *     responses:
 *       '200': { description: Par de tokens renovado }
 *       '401': { description: Sesión no válida }
 */
authRouter.post('/auth/refresh', validate({ body: refreshTokenSchema }), postRefresh);

/**
 * @openapi
 * /auth/logout:
 *   post:
 *     tags: [Auth]
 *     summary: Revoca la sesión en el servidor
 *     description: Responde 204 siempre, también si el token no existe.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken: { type: string }
 *     responses:
 *       '204': { description: Sesión revocada }
 */
authRouter.post('/auth/logout', validate({ body: refreshTokenSchema }), postLogout);
