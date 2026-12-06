import { Router } from 'express';
import { authenticate } from '../../common/middlewares/authenticate';
import { authorize } from '../../common/middlewares/authorize';
import { getDashboard } from './analytics.controller';

export const analyticsRouter = Router();

const merchantOnly = [authenticate, authorize('merchant')];

/**
 * @openapi
 * /merchant/dashboard:
 *   get:
 *     tags: [Analytics]
 *     summary: Resumen del comercio de los últimos 7 días (M03 · RF-21)
 *     description: >-
 *       Cifras anónimas y consolidadas del local de la sesión: visitas (check-ins válidos),
 *       cupones redimidos, promociones activas, calificación, visitas por día y la lista de
 *       «Primeros pasos». Los días son los de America/Bogota; la ventana termina hoy. Si el
 *       comercio aún no registró su local responde con ceros y `business.placeId: null`.
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       '200':
 *         description: Resumen del comercio
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: object
 *                   properties:
 *                     business:
 *                       type: object
 *                       properties:
 *                         name: { type: string, example: Taller de cerámica La Ceiba }
 *                         placeId: { type: string, nullable: true, example: 665f1c2e9b1d8a0012a4c3d1 }
 *                     today: { type: string, example: '2026-10-20' }
 *                     summary:
 *                       type: object
 *                       properties:
 *                         visits: { type: integer, example: 165 }
 *                         couponsRedeemed: { type: integer, example: 40 }
 *                         redemptionRate: { type: integer, example: 24 }
 *                         activePromotions: { type: integer, example: 2 }
 *                         promotionsAtLimitToday: { type: integer, example: 1 }
 *                         ratingAverage: { type: number, example: 4.7 }
 *                         ratingCount: { type: integer, example: 38 }
 *                     visitsByDay:
 *                       type: array
 *                       description: Siete filas, la más antigua primero.
 *                       items:
 *                         type: object
 *                         properties:
 *                           date: { type: string, example: '2026-10-14' }
 *                           weekday: { type: integer, minimum: 1, maximum: 7, description: 1 = lunes … 7 = domingo }
 *                           visits: { type: integer, example: 14 }
 *                     onboarding:
 *                       type: object
 *                       properties:
 *                         completed: { type: integer, example: 2 }
 *                         total: { type: integer, example: 5 }
 *                         steps:
 *                           type: array
 *                           items:
 *                             type: object
 *                             properties:
 *                               id: { type: string, enum: [account, profile, story, qr, promotion] }
 *                               label: { type: string, example: Crear tu cuenta }
 *                               done: { type: boolean }
 *       '401': { description: Sin sesión, content: { application/json: { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }
 *       '403': { description: La cuenta no es de comercio, content: { application/json: { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }
 */
analyticsRouter.get('/merchant/dashboard', ...merchantOnly, getDashboard);
