import { Router } from 'express';
import { authenticate } from '../../common/middlewares/authenticate';
import { authorize } from '../../common/middlewares/authorize';
import { validate } from '../../common/middlewares/validate';
import { idParamSchema } from '../../common/schemas/object-id';
import {
  createCategorySchema,
  listCategoriesQuerySchema,
  updateCategorySchema,
} from './catalog.schema';
import {
  getAdminCategories,
  getCategories,
  patchCategory,
  postCategory,
} from './catalog.controller';

export const catalogRouter = Router();

/**
 * @openapi
 * /categories:
 *   get:
 *     tags: [Catalog]
 *     summary: Lista las categorías activas (pública, sin sesión)
 *     description: Ordenadas por `sortOrder`. Solo incluye las activas.
 *     parameters:
 *       - in: query
 *         name: appliesTo
 *         schema: { type: string, enum: [heritage, business] }
 *         description: Filtra por tipo de lugar al que aplica la categoría
 *     responses:
 *       '200':
 *         description: Categorías activas
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/Category' }
 *       '400':
 *         description: Filtro inválido
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
catalogRouter.get('/categories', validate({ query: listCategoriesQuerySchema }), getCategories);

/**
 * @openapi
 * /admin/categories:
 *   get:
 *     tags: [Catalog]
 *     summary: Lista todas las categorías, incluidas las desactivadas (admin)
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       '200':
 *         description: Todas las categorías, con cuántos lugares usan cada una (placesCount)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/AdminCategory' }
 *       '401':
 *         description: Sin sesión
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '403':
 *         description: No es administrador
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
catalogRouter.get('/admin/categories', authenticate, authorize('admin'), getAdminCategories);

/**
 * @openapi
 * /categories:
 *   post:
 *     tags: [Catalog]
 *     summary: Crea una categoría (admin)
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [code, name, appliesTo]
 *             properties:
 *               code: { type: string, pattern: '^[a-z0-9-]+$', maxLength: 60, example: museos }
 *               name: { type: string, maxLength: 80, example: Museos }
 *               description: { type: string, maxLength: 300 }
 *               icon: { type: string, nullable: true, maxLength: 2048 }
 *               appliesTo:
 *                 type: array
 *                 minItems: 1
 *                 items: { type: string, enum: [heritage, business] }
 *               sortOrder: { type: integer, minimum: 0, description: 'Por defecto, al final' }
 *               active: { type: boolean, default: true }
 *     responses:
 *       '201':
 *         description: Categoría creada
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data: { $ref: '#/components/schemas/Category' }
 *       '400':
 *         description: Datos inválidos
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '401':
 *         description: Sin sesión
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '403':
 *         description: No es administrador
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '409':
 *         description: Ya existe una categoría con ese código
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
catalogRouter.post(
  '/categories',
  authenticate,
  authorize('admin'),
  validate({ body: createCategorySchema }),
  postCategory,
);

/**
 * @openapi
 * /categories/{id}:
 *   patch:
 *     tags: [Catalog]
 *     summary: Edita o desactiva una categoría (admin)
 *     description: >
 *       El `code` no se puede cambiar (400). `active: false` desactiva la categoría
 *       sin borrar nada: los lugares que la usan siguen igual.
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, example: 665f1c2e9b1d8a0012a4c3d1 }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             minProperties: 1
 *             properties:
 *               name: { type: string, maxLength: 80 }
 *               description: { type: string, maxLength: 300 }
 *               icon: { type: string, nullable: true, maxLength: 2048 }
 *               appliesTo:
 *                 type: array
 *                 minItems: 1
 *                 items: { type: string, enum: [heritage, business] }
 *               sortOrder: { type: integer, minimum: 0 }
 *               active: { type: boolean }
 *     responses:
 *       '200':
 *         description: Categoría actualizada
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data: { $ref: '#/components/schemas/Category' }
 *       '400':
 *         description: Datos inválidos o intento de cambiar el código
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '401':
 *         description: Sin sesión
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '403':
 *         description: No es administrador
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '404':
 *         description: Categoría no encontrada
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
catalogRouter.patch(
  '/categories/:id',
  authenticate,
  authorize('admin'),
  validate({ params: idParamSchema, body: updateCategorySchema }),
  patchCategory,
);
