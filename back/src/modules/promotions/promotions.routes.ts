import { Router } from 'express';
import { validate } from '../../common/middlewares/validate';
import { getPromotions } from './promotions.controller';
import { listPromotionsQuerySchema } from './promotions.schema';

export const promotionsRouter = Router();

/**
 * @openapi
 * /promotions:
 *   get:
 *     tags: [Promotions]
 *     summary: Lista promociones vigentes de un lugar (T07)
 *     description: >-
 *       Sin sesión. Solo devuelve promociones activas y vigentes, ordenadas por
 *       fecha de vencimiento ascendente. Si no hay promociones, devuelve un array vacío.
 *     parameters:
 *       - in: query
 *         name: placeId
 *         required: true
 *         description: Id del lugar como ObjectId de 24 caracteres hexadecimales.
 *         schema:
 *           type: string
 *           pattern: '^[0-9a-fA-F]{24}$'
 *           example: 656000000000000000000007
 *     responses:
 *       '200':
 *         description: Promociones vigentes del lugar (puede ser una lista vacía)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/PromotionBrief' }
 *       '400':
 *         description: Falta `placeId` o no es un ObjectId válido
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '503':
 *         description: Base de datos no disponible
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
promotionsRouter.get('/promotions', validate({ query: listPromotionsQuerySchema }), getPromotions);
