import express, { Router, type RequestHandler } from 'express';
import multer from 'multer';
import { authenticate } from '../../common/middlewares/authenticate';
import { authorize } from '../../common/middlewares/authorize';
import { qrScanRateLimiter } from '../../common/middlewares/rate-limit';
import { validate } from '../../common/middlewares/validate';
import { idParamSchema } from '../../common/schemas/object-id';
import { AppError } from '../../common/errors/app-error';
import { env } from '../../config/env';
import {
  createBusinessPlaceSchema,
  createHeritageSiteSchema,
  deletePlacePhotoSchema,
  listHeritageSitesQuerySchema,
  listPlacesQuerySchema,
  reorderPlacePhotosSchema,
  updateBusinessPlaceSchema,
  updateHeritageSiteSchema,
} from './places.schema';
import {
  deleteHeritageSiteById,
  deleteHeritageSitePhoto,
  deleteOwnPlacePhoto,
  getHeritageSiteById,
  getHeritageSites,
  getOwnPlaceHandler,
  getPlaceById,
  getOwnPlaceQr,
  getOwnPlaceQrPoster,
  getPlaces,
  getQrRedirect,
  patchHeritageSite,
  patchOwnPlace,
  postHeritageSite,
  postHeritageSitePhoto,
  postOwnPlace,
  postOwnPlacePhoto,
  postOwnPlaceQrRegenerate,
  publishHeritageSiteById,
  putHeritageSitePhotosOrder,
  putOwnPlacePhotosOrder,
  unpublishHeritageSiteById,
} from './places.controller';

export const placesRouter = Router();

/** Todo `/admin/heritage-sites` exige sesión de administrador. */
const adminOnly = [authenticate, authorize('admin')];

/** `/merchant/place` es el local propio: exige sesión de comercio y el dueño sale de ella. */
const merchantOnly = [authenticate, authorize('merchant')];

/** Las fotos subidas se sirven bajo `/api/v1/media/...` (el router se monta en `API_PREFIX`). */
placesRouter.use('/media', express.static(env.MEDIA_DIR));

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES },
});

/**
 * `multer.single('photo')` con sus errores traducidos a `AppError`: un `LIMIT_FILE_SIZE`
 * es un 400 del cliente, no un 500 interno.
 */
const uploadSinglePhoto: RequestHandler = (req, res, next) => {
  photoUpload.single('photo')(req, res, (err) => {
    if (!err) {
      next();
      return;
    }
    if (err instanceof multer.MulterError) {
      next(
        AppError.badRequest(
          err.code === 'LIMIT_FILE_SIZE'
            ? 'La foto no puede superar 5 MB'
            : 'No se pudo procesar la foto',
        ),
      );
      return;
    }
    next(err);
  });
};

/**
 * @openapi
 * /places:
 *   get:
 *     tags: [Places]
 *     summary: Lista pública de lugares (T01 «Cerca de ti»)
 *     description: >-
 *       Lista los lugares publicados con su nombre, tipo y —si la petición trae
 *       `near`— la distancia en metros a la ubicación del usuario, ordenada de
 *       más cercano a más lejano. Sin `near`, el orden por defecto es popularidad
 *       descendente. Los lugares en `draft`, `paused`, `archived` o borrados nunca
 *       aparecen.
 *     parameters:
 *       - in: query
 *         name: near
 *         required: false
 *         description: Ubicación del usuario como `lng,lat` (el orden importa).
 *         schema: { type: string, pattern: '^-?\d+(\.\d+)?,-?\d+(\.\d+)?$', example: '-75.6946,4.8143' }
 *       - in: query
 *         name: radiusM
 *         required: false
 *         description: Radio de búsqueda en metros. Requiere `near`.
 *         schema: { type: integer, minimum: 1, maximum: 50000, default: 5000, example: 2000 }
 *       - { in: query, name: page, schema: { type: integer, minimum: 1, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, minimum: 1, maximum: 50, default: 20 } }
 *     responses:
 *       '200':
 *         description: Página de lugares
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: object
 *                   properties:
 *                     items:
 *                       type: array
 *                       items: { $ref: '#/components/schemas/PlaceListItem' }
 *                     pagination: { $ref: '#/components/schemas/Pagination' }
 *       '400':
 *         description: Query inválido (formato de `near`, `radiusM` sin `near`, paginación)
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '503':
 *         description: Base de datos no disponible
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
placesRouter.get('/places', validate({ query: listPlacesQuerySchema }), getPlaces);

/**
 * @openapi
 * /places/{id}:
 *   get:
 *     tags: [Places]
 *     summary: Ficha pública de un lugar (mockup 10 · T07 «Ficha del lugar»)
 *     description: >-
 *       Primera rebanada de la ficha (contrato §5.3): nombre, tipo, categorías con
 *       nombre, dirección, horario con sus excepciones y el puntaje con su número de
 *       calificaciones. Sin sesión. Solo lugares publicados: un lugar en `draft`,
 *       `paused`, `archived` o borrado lógico responde `404` (no se revela que existe).
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         description: 'Id del lugar (ObjectId de 24 hex). Único parámetro: sin query.'
 *         schema: { type: string, pattern: '^[0-9a-fA-F]{24}$' }
 *     responses:
 *       '200':
 *         description: Ficha pública del lugar
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data: { $ref: '#/components/schemas/PlacePublicDetail' }
 *       '400':
 *         description: Id inválido
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '404':
 *         description: No existe o no está publicado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '503':
 *         description: Base de datos no disponible
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
placesRouter.get('/places/:id', validate({ params: idParamSchema }), getPlaceById);

/**
 * @openapi
 * /admin/heritage-sites:
 *   post:
 *     tags: [Places]
 *     summary: Da de alta un sitio patrimonial (admin)
 *     description: >
 *       Se publica con los mismos datos que un negocio (fotos, horarios, ubicación,
 *       categorías, tiempo de visita) pero sin dueño ni QR. Las categorías deben estar
 *       activas y aplicar a `heritage`.
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/HeritageSiteInput' }
 *     responses:
 *       '201':
 *         description: Sitio creado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data: { $ref: '#/components/schemas/HeritageSite' }
 *       '400':
 *         description: Datos inválidos o categorías no válidas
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
 */
placesRouter.post(
  '/admin/heritage-sites',
  ...adminOnly,
  validate({ body: createHeritageSiteSchema }),
  postHeritageSite,
);

/**
 * @openapi
 * /admin/heritage-sites:
 *   get:
 *     tags: [Places]
 *     summary: Lista los sitios patrimoniales, incluidos los despublicados (admin)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, minimum: 1, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, minimum: 1, maximum: 50, default: 20 } }
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [draft, published, paused, archived] }
 *     responses:
 *       '200':
 *         description: Página de sitios patrimoniales
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: object
 *                   properties:
 *                     items:
 *                       type: array
 *                       items: { $ref: '#/components/schemas/HeritageSite' }
 *                     pagination: { $ref: '#/components/schemas/Pagination' }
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
placesRouter.get(
  '/admin/heritage-sites',
  ...adminOnly,
  validate({ query: listHeritageSitesQuerySchema }),
  getHeritageSites,
);

/**
 * @openapi
 * /admin/heritage-sites/{id}:
 *   get:
 *     tags: [Places]
 *     summary: Ficha de un sitio patrimonial (admin)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       '200':
 *         description: Sitio patrimonial
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data: { $ref: '#/components/schemas/HeritageSite' }
 *       '400':
 *         description: Id inválido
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
 *         description: No encontrado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
placesRouter.get(
  '/admin/heritage-sites/:id',
  ...adminOnly,
  validate({ params: idParamSchema }),
  getHeritageSiteById,
);

/**
 * @openapi
 * /admin/heritage-sites/{id}:
 *   patch:
 *     tags: [Places]
 *     summary: Edita un sitio patrimonial (admin)
 *     description: Edición parcial; el estado se cambia solo con publish/unpublish.
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/HeritageSiteInput' }
 *     responses:
 *       '200':
 *         description: Sitio actualizado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data: { $ref: '#/components/schemas/HeritageSite' }
 *       '400':
 *         description: Datos inválidos o categorías no válidas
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
 *         description: No encontrado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
placesRouter.patch(
  '/admin/heritage-sites/:id',
  ...adminOnly,
  validate({ params: idParamSchema, body: updateHeritageSiteSchema }),
  patchHeritageSite,
);

/**
 * @openapi
 * /admin/heritage-sites/{id}/publish:
 *   post:
 *     tags: [Places]
 *     summary: Publica (o vuelve a publicar) un sitio patrimonial (admin)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       '200':
 *         description: Sitio publicado (idempotente)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data: { $ref: '#/components/schemas/HeritageSite' }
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
 *         description: No encontrado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
placesRouter.post(
  '/admin/heritage-sites/:id/publish',
  ...adminOnly,
  validate({ params: idParamSchema }),
  publishHeritageSiteById,
);

/**
 * @openapi
 * /admin/heritage-sites/{id}/unpublish:
 *   post:
 *     tags: [Places]
 *     summary: Despublica un sitio patrimonial (admin)
 *     description: >
 *       El sitio pasa a `archived`: desaparece de búsquedas y rutas pero conserva su
 *       registro (check-ins y métricas). Se revierte con publish.
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       '200':
 *         description: Sitio despublicado (idempotente)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data: { $ref: '#/components/schemas/HeritageSite' }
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
 *         description: No encontrado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
placesRouter.post(
  '/admin/heritage-sites/:id/unpublish',
  ...adminOnly,
  validate({ params: idParamSchema }),
  unpublishHeritageSiteById,
);

/**
 * @openapi
 * /admin/heritage-sites/{id}:
 *   delete:
 *     tags: [Places]
 *     summary: Elimina un sitio patrimonial (admin)
 *     description: >-
 *       Borrado lógico: el sitio sale de la lista del admin, de búsquedas y de rutas, pero el
 *       documento se conserva (check-ins y métricas). Para ocultarlo de forma reversible usa
 *       unpublish.
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     responses:
 *       '204':
 *         description: Sitio eliminado (sin cuerpo)
 *       '400':
 *         description: Id inválido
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
 *         description: No existe o ya estaba eliminado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
placesRouter.delete(
  '/admin/heritage-sites/:id',
  ...adminOnly,
  validate({ params: idParamSchema }),
  deleteHeritageSiteById,
);

/**
 * @openapi
 * /admin/heritage-sites/{id}/photos:
 *   post:
 *     tags: [Places]
 *     summary: Sube una foto a un sitio patrimonial (admin)
 *     description: >-
 *       Se guarda en MEDIA_DIR/photos y se sirve en MEDIA_BASE_URL/photos/... La URL queda en
 *       `photos` del sitio. Máximo 8 fotos de 5 MB (JPEG, PNG o WEBP).
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [photo]
 *             properties:
 *               photo: { type: string, format: binary }
 *     responses:
 *       '200': { description: Sitio con la foto añadida }
 *       '400': { description: No es una imagen, supera 5 MB o id inválido }
 *       '404': { description: Sitio no encontrado }
 *       '409': { description: Ya tiene 8 fotos }
 *       default: { description: Error de sesión o de rol }
 *   delete:
 *     tags: [Places]
 *     summary: Borra una foto de un sitio patrimonial (admin)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [url]
 *             properties:
 *               url: { type: string }
 *     responses:
 *       '200': { description: Sitio con la foto borrada }
 *       '400': { description: URL o id inválidos }
 *       '404': { description: Sitio o foto no encontrados }
 *       default: { description: Error de sesión o de rol }
 */
placesRouter.post(
  '/admin/heritage-sites/:id/photos',
  ...adminOnly,
  validate({ params: idParamSchema }),
  uploadSinglePhoto,
  postHeritageSitePhoto,
);

placesRouter.delete(
  '/admin/heritage-sites/:id/photos',
  ...adminOnly,
  validate({ params: idParamSchema, body: deletePlacePhotoSchema }),
  deleteHeritageSitePhoto,
);

/**
 * @openapi
 * /admin/heritage-sites/{id}/photos/order:
 *   put:
 *     tags: [Places]
 *     summary: Reordena las fotos de un sitio patrimonial (admin)
 *     security: [{ bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [urls]
 *             properties:
 *               urls: { type: array, items: { type: string } }
 *     responses:
 *       '200': { description: Orden de fotos actualizado }
 *       '400': { description: El conjunto de URLs no coincide con las fotos actuales }
 *       '404': { description: Sitio no encontrado }
 *       default: { description: Error de sesión o de rol }
 */
placesRouter.put(
  '/admin/heritage-sites/:id/photos/order',
  ...adminOnly,
  validate({ params: idParamSchema, body: reorderPlacePhotosSchema }),
  putHeritageSitePhotosOrder,
);

/**
 * @openapi
 * /merchant/place:
 *   post:
 *     tags: [Places]
 *     summary: Da de alta el local del comercio autenticado
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       '201': { description: Local creado en borrador, con su token de QR }
 *       '409': { description: El comercio ya tiene un local }
 *       default: { description: Error de validación, de sesión o de rol }
 */
placesRouter.post(
  '/merchant/place',
  ...merchantOnly,
  validate({ body: createBusinessPlaceSchema }),
  postOwnPlace,
);

/**
 * @openapi
 * /merchant/place:
 *   get:
 *     tags: [Places]
 *     summary: Devuelve el local del comercio autenticado
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       '200': { description: "El local propio, con estado, QR y `shortCode` (el «ID del local» que muestra M05, ej. CER-0042; se calcula, no se guarda)" }
 *       '404': { description: Todavía no registró un local }
 *       default: { description: Error de sesión o de rol }
 */
placesRouter.get('/merchant/place', ...merchantOnly, getOwnPlaceHandler);

/**
 * @openapi
 * /merchant/place:
 *   patch:
 *     tags: [Places]
 *     summary: Edita el local del comercio autenticado
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       '200': { description: Local actualizado }
 *       '400': { description: Datos inválidos o categoría no válida }
 *       '404': { description: Todavía no registró un local }
 *       default: { description: Error de sesión o de rol }
 */
placesRouter.patch(
  '/merchant/place',
  ...merchantOnly,
  validate({ body: updateBusinessPlaceSchema }),
  patchOwnPlace,
);

/**
 * @openapi
 * /merchant/place/photos:
 *   post:
 *     tags: [Places]
 *     summary: Sube una foto al local del comercio autenticado
 *     security: [{ bearerAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [photo]
 *             properties:
 *               photo: { type: string, format: binary }
 *     responses:
 *       '200': { description: Local con la foto añadida }
 *       '400': { description: No es una imagen o supera 5 MB }
 *       '404': { description: Todavía no registró un local }
 *       '409': { description: Ya tiene 8 fotos }
 *       default: { description: Error de sesión o de rol }
 */
placesRouter.post(
  '/merchant/place/photos',
  ...merchantOnly,
  uploadSinglePhoto,
  postOwnPlacePhoto,
);

/**
 * @openapi
 * /merchant/place/photos:
 *   delete:
 *     tags: [Places]
 *     summary: Borra una foto del local del comercio autenticado
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       '200': { description: Local con la foto borrada }
 *       '400': { description: URL inválida }
 *       '404': { description: Local o foto no encontrados }
 *       default: { description: Error de sesión o de rol }
 */
placesRouter.delete(
  '/merchant/place/photos',
  ...merchantOnly,
  validate({ body: deletePlacePhotoSchema }),
  deleteOwnPlacePhoto,
);

/**
 * @openapi
 * /merchant/place/photos/order:
 *   put:
 *     tags: [Places]
 *     summary: Reordena las fotos del local del comercio autenticado
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       '200': { description: Orden de fotos actualizado }
 *       '400': { description: El conjunto de URLs no coincide con las fotos actuales }
 *       '404': { description: Todavía no registró un local }
 *       default: { description: Error de sesión o de rol }
 */
placesRouter.put(
  '/merchant/place/photos/order',
  ...merchantOnly,
  validate({ body: reorderPlacePhotosSchema }),
  putOwnPlacePhotosOrder,
);

/**
 * @openapi
 * /q/{token}:
 *   get:
 *     tags: [Places]
 *     summary: Redirige el código QR de un local a su ficha pública
 *     parameters:
 *       - { in: path, name: token, required: true, schema: { type: string } }
 *     responses:
 *       '302': { description: Redirige a la ficha pública del local }
 *       '404': { description: QR desconocido, inactivo, despublicado o borrado }
 */
placesRouter.get('/q/:token', qrScanRateLimiter, getQrRedirect);

/**
 * @openapi
 * /merchant/place/qr:
 *   get:
 *     tags: [Places]
 *     summary: PNG del QR del local propio (2000×2000)
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       '200':
 *         description: PNG de 2000×2000 del código QR
 *         content:
 *           image/png:
 *             schema: { type: string, format: binary }
 *       '404': { description: Todavía no registró un local }
 *       default: { description: Error de sesión o de rol }
 */
placesRouter.get('/merchant/place/qr', ...merchantOnly, getOwnPlaceQr);

/**
 * @openapi
 * /merchant/place/qr/poster:
 *   get:
 *     tags: [Places]
 *     summary: Cartel PDF imprimible del local (M05)
 *     description: A4 con banner de la ilustración del patrimonio, la frase «Escanea y suma tu visita», el QR, el nombre y la dirección del local, y «Turismo Patrimonial». Al descargarlo marca `qr.printedAt`.
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       '200':
 *         description: Cartel imprimible en PDF
 *         content:
 *           application/pdf:
 *             schema: { type: string, format: binary }
 *       '404': { description: Todavía no registró un local }
 *       default: { description: Error de sesión o de rol }
 */
placesRouter.get('/merchant/place/qr/poster', ...merchantOnly, getOwnPlaceQrPoster);

/**
 * @openapi
 * /merchant/place/qr/regenerate:
 *   post:
 *     tags: [Places]
 *     summary: Regenera el token del QR del local propio
 *     security: [{ bearerAuth: [] }]
 *     responses:
 *       '200': { description: Local con el nuevo token del QR }
 *       '404': { description: Todavía no registró un local }
 *       default: { description: Error de sesión o de rol }
 */
placesRouter.post('/merchant/place/qr/regenerate', ...merchantOnly, postOwnPlaceQrRegenerate);
