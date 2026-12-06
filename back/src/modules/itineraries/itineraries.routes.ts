import { Router } from 'express';
import {
  optionalAuthenticate,
  resolveActor,
} from '../../common/middlewares/optional-authenticate';
import { validate } from '../../common/middlewares/validate';
import { idParamSchema } from '../../common/schemas/object-id';
import { paginationQuerySchema } from '../../common/schemas/pagination';
import {
  reorderStopsSchema,
  replaceStopSchema,
  saveItinerarySchema,
  suggestItinerarySchema,
  stopParamsSchema,
} from './itineraries.schema';
import {
  deleteItineraryById,
  deleteStop,
  getItineraries,
  getItineraryById,
  getReplacements,
  getStopDirections,
  postItinerary,
  postItinerarySuggest,
  postOptimize,
  postReplacement,
  putStopsOrder,
} from './itineraries.controller';

export const itinerariesRouter = Router();

/** Cuenta (Bearer) o turista anónimo (`X-Anonymous-Id`). */
const actorAccess = [optionalAuthenticate, resolveActor];

/**
 * @openapi
 * /itineraries/suggest:
 *   post:
 *     tags: [Itineraries]
 *     summary: Genera dos opciones de ruta sin guardarlas
 *     description: >
 *       Endpoint público y de solo lectura. Usa la fecha actual en America/Bogota, categorías
 *       activas y lugares publicados. Con `originLocation` incluye el tramo desde ese origen y
 *       prioriza la proximidad; sin ubicación limita los candidatos a Pereira. Cada visita debe
 *       caber completa en un tramo abierto. Las opciones deben diferir en al menos una parada.
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: false
 *             required: [parameters]
 *             properties:
 *               parameters:
 *                 type: object
 *                 additionalProperties: false
 *                 required: [startTime, endTime, interests]
 *                 properties:
 *                   startTime: { type: string, pattern: '^([01][0-9]|2[0-3]):[0-5][0-9]$', example: '10:00' }
 *                   endTime: { type: string, pattern: '^([01][0-9]|2[0-3]):[0-5][0-9]$', example: '16:00', description: 'Posterior a startTime; ventana máxima de 12 h' }
 *                   interests:
 *                     type: array
 *                     minItems: 1
 *                     maxItems: 20
 *                     uniqueItems: true
 *                     items: { type: string, pattern: '^[0-9a-fA-F]{24}$' }
 *                   originLocation:
 *                     type: object
 *                     additionalProperties: false
 *                     required: [latitude, longitude]
 *                     properties:
 *                       latitude: { type: number, minimum: -90, maximum: 90, example: 4.8143 }
 *                       longitude: { type: number, minimum: -180, maximum: 180, example: -75.6946 }
 *     responses:
 *       '200':
 *         description: Las dos opciones autocontenidas para mostrar en T04
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [success, data]
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data: { $ref: '#/components/schemas/ItinerarySuggestion' }
 *       '400':
 *         description: Request inválido o algún interés no pertenece a una categoría activa
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '422':
 *         description: No se pudieron generar dos rutas distintas que cumplan las reglas
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - { $ref: '#/components/schemas/ErrorResponse' }
 *               example:
 *                 success: false
 *                 error:
 *                   code: ROUTES_NOT_GENERATED
 *                   message: No se pudieron generar las dos rutas solicitadas.
 *       '503':
 *         description: Base de datos no disponible
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
itinerariesRouter.post(
  '/itineraries/suggest',
  validate({ body: suggestItinerarySchema }),
  postItinerarySuggest,
);

/**
 * @openapi
 * /itineraries:
 *   post:
 *     tags: [Itineraries]
 *     summary: Guarda una ruta (con o sin cuenta)
 *     description: >
 *       Sin cuenta se identifica el dispositivo con la cabecera `X-Anonymous-Id` (UUID, sin
 *       datos personales). Es un upsert por `clientId`: guardar dos veces la misma ruta no la
 *       duplica (la primera vez responde 201 y las siguientes 200). Nombre, ubicación y
 *       tiempos los calcula el servidor a partir de los lugares, respetando el orden enviado.
 *     security: [{}, { bearerAuth: [] }]
 *     parameters:
 *       - in: header
 *         name: X-Anonymous-Id
 *         schema: { type: string, format: uuid }
 *         description: Obligatoria si no se envía token
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [clientId, parameters, stops]
 *             properties:
 *               clientId: { type: string, minLength: 8, maxLength: 64, example: 'a3f1c9e2-7b1d-4c55-9d1a-0e6f2b7c8d15' }
 *               title:
 *                 type: string
 *                 nullable: true
 *                 minLength: 1
 *                 maxLength: 80
 *                 example: 'Centro histórico'
 *                 description: Opcional. Omitido conserva el título actual; null lo borra.
 *               parameters:
 *                 type: object
 *                 required: [date, startTime, endTime]
 *                 properties:
 *                   date: { type: string, example: '2026-12-05' }
 *                   startTime: { type: string, example: '10:00' }
 *                   endTime: { type: string, example: '16:00', description: 'Ventana máxima de 12 h' }
 *                   interests: { type: array, items: { type: string } }
 *                   originLocation:
 *                     type: object
 *                     properties:
 *                       latitude: { type: number }
 *                       longitude: { type: number }
 *                   maxRadiusM: { type: integer }
 *               stops:
 *                 type: array
 *                 minItems: 1
 *                 maxItems: 10
 *                 items:
 *                   type: object
 *                   required: [placeId]
 *                   properties:
 *                     placeId: { type: string }
 *     responses:
 *       '201':
 *         description: Ruta guardada por primera vez
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data: { $ref: '#/components/schemas/Itinerary' }
 *       '200':
 *         description: La ruta ya existía; se actualizó sin duplicarla
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data: { $ref: '#/components/schemas/Itinerary' }
 *       '400':
 *         description: Datos inválidos, falta X-Anonymous-Id, más de 10 paradas o ventana mayor a 12 h
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '401':
 *         description: Token inválido o vencido
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '404':
 *         description: El clientId pertenece a otra persona
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '409':
 *         description: Algún lugar no existe o no está publicado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
itinerariesRouter.post(
  '/itineraries',
  ...actorAccess,
  validate({ body: saveItinerarySchema }),
  postItinerary,
);

/**
 * @openapi
 * /itineraries/{id}/stops/order:
 *   put:
 *     tags: [Itineraries]
 *     summary: Reordena las paradas a mano y recalcula tiempos y distancias
 *     description: >
 *       Guarda el orden elegido. Nunca re-optimiza: la optimización automática solo ocurre
 *       si el turista la pide.
 *     security: [{}, { bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *       - in: header
 *         name: X-Anonymous-Id
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [placeIds]
 *             properties:
 *               placeIds:
 *                 type: array
 *                 description: Exactamente las paradas actuales, en el nuevo orden
 *                 items: { type: string }
 *     responses:
 *       '200':
 *         description: Ruta con el nuevo orden y los tiempos recalculados
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data: { $ref: '#/components/schemas/Itinerary' }
 *       '400':
 *         description: placeIds no es una permutación de las paradas actuales, o falta X-Anonymous-Id
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '401':
 *         description: Token inválido o vencido
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '404':
 *         description: Ruta no encontrada (o de otra persona)
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
itinerariesRouter.put(
  '/itineraries/:id/stops/order',
  ...actorAccess,
  validate({ params: idParamSchema, body: reorderStopsSchema }),
  putStopsOrder,
);

/**
 * @openapi
 * /itineraries/{id}/optimize:
 *   post:
 *     tags: [Itineraries]
 *     summary: Optimiza el orden de las paradas (TSP, botón «Optimizar ruta»)
 *     description: >-
 *       Reordena las paradas guardadas para recorrer la menor distancia a pie, con cada visita
 *       completa dentro del horario de apertura del lugar y de la ventana del plan. Parte del
 *       origen si la ruta lo tiene. Solo corre cuando se pide: reordenar a mano nunca re-optimiza
 *       y deja `optimizedByTsp` en false. Si ningún orden cumple los horarios responde 409 y la
 *       ruta no cambia.
 *     security: [{}, { bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *       - in: header
 *         name: X-Anonymous-Id
 *         schema: { type: string, format: uuid }
 *     responses:
 *       '200':
 *         description: Ruta con el nuevo orden, horarios y totales recalculados
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data: { $ref: '#/components/schemas/Itinerary' }
 *       '400':
 *         description: Id inválido o falta X-Anonymous-Id
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '401':
 *         description: Token inválido o vencido
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '404':
 *         description: Ruta no encontrada (o de otra persona)
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '409':
 *         description: Ningún orden cumple los horarios, o hay paradas que ya no están publicadas
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
itinerariesRouter.post(
  '/itineraries/:id/optimize',
  ...actorAccess,
  validate({ params: idParamSchema }),
  postOptimize,
);

/**
 * @openapi
 * /itineraries/{id}/stops/{placeId}/directions:
 *   get:
 *     tags: [Itineraries]
 *     summary: «Cómo llegar» a una parada (enlaces de navegación externa)
 *     description: >-
 *       Coordenadas exactas de la parada y enlaces para abrir la navegación a pie en Google Maps,
 *       Waze o Apple Maps. Los enlaces no fijan el punto de partida: la app usa la ubicación
 *       actual del teléfono. `previous` es la parada anterior (o el origen del plan) por si el
 *       front quiere dibujar el tramo.
 *     security: [{}, { bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *       - { in: path, name: placeId, required: true, schema: { type: string } }
 *       - in: header
 *         name: X-Anonymous-Id
 *         schema: { type: string, format: uuid }
 *     responses:
 *       '200':
 *         description: Destino y enlaces de navegación
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data: { $ref: '#/components/schemas/StopDirections' }
 *       '400':
 *         description: Id inválido o falta X-Anonymous-Id
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '401':
 *         description: Token inválido o vencido
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '404':
 *         description: Ruta o parada no encontrada
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
itinerariesRouter.get(
  '/itineraries/:id/stops/:placeId/directions',
  ...actorAccess,
  validate({ params: stopParamsSchema }),
  getStopDirections,
);

/**
 * @openapi
 * /itineraries:
 *   get:
 *     tags: [Itineraries]
 *     summary: Historial de rutas guardadas (paginado)
 *     description: >
 *       Devuelve solo las rutas de quien consulta (cuenta o dispositivo anónimo), las más
 *       recientes primero.
 *     security: [{}, { bearerAuth: [] }]
 *     parameters:
 *       - { in: query, name: page, schema: { type: integer, minimum: 1, default: 1 } }
 *       - { in: query, name: limit, schema: { type: integer, minimum: 1, maximum: 50, default: 20 } }
 *       - in: header
 *         name: X-Anonymous-Id
 *         schema: { type: string, format: uuid }
 *         description: Obligatoria si no se envía token
 *     responses:
 *       '200':
 *         description: Página de rutas guardadas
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
 *                       items: { $ref: '#/components/schemas/ItinerarySummary' }
 *                     pagination: { $ref: '#/components/schemas/Pagination' }
 *       '400':
 *         description: Paginación inválida o falta X-Anonymous-Id
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '401':
 *         description: Token inválido o vencido
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
itinerariesRouter.get(
  '/itineraries',
  ...actorAccess,
  validate({ query: paginationQuerySchema }),
  getItineraries,
);

/**
 * @openapi
 * /itineraries/{id}:
 *   get:
 *     tags: [Itineraries]
 *     summary: Recupera una ruta completa para verla en el mapa
 *     security: [{}, { bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *       - in: header
 *         name: X-Anonymous-Id
 *         schema: { type: string, format: uuid }
 *     responses:
 *       '200':
 *         description: Ruta con todas sus paradas
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data: { $ref: '#/components/schemas/Itinerary' }
 *       '400':
 *         description: Id inválido o falta X-Anonymous-Id
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '401':
 *         description: Token inválido o vencido
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '404':
 *         description: Ruta no encontrada (o de otra persona)
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
itinerariesRouter.get(
  '/itineraries/:id',
  ...actorAccess,
  validate({ params: idParamSchema }),
  getItineraryById,
);

/**
 * @openapi
 * /itineraries/{id}:
 *   delete:
 *     tags: [Itineraries]
 *     summary: Elimina una ruta guardada del historial
 *     description: >-
 *       Borrado lógico: la ruta deja de aparecer en el historial y en el detalle. Su `clientId`
 *       queda reservado; volver a guardarlo responde 404, así que el cliente debe usar uno nuevo.
 *     security: [{}, { bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *       - in: header
 *         name: X-Anonymous-Id
 *         schema: { type: string, format: uuid }
 *     responses:
 *       '204':
 *         description: Ruta eliminada (sin cuerpo)
 *       '400':
 *         description: Id inválido o falta X-Anonymous-Id
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '401':
 *         description: Token inválido o vencido
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '404':
 *         description: Ruta no encontrada, de otra persona o ya eliminada
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
itinerariesRouter.delete(
  '/itineraries/:id',
  ...actorAccess,
  validate({ params: idParamSchema }),
  deleteItineraryById,
);

/**
 * @openapi
 * /itineraries/{id}/stops/{placeId}:
 *   delete:
 *     tags: [Itineraries]
 *     summary: Quita una parada y recalcula duración y distancia
 *     description: La ruta puede quedar sin paradas (totales en 0).
 *     security: [{}, { bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *       - { in: path, name: placeId, required: true, schema: { type: string } }
 *       - in: header
 *         name: X-Anonymous-Id
 *         schema: { type: string, format: uuid }
 *     responses:
 *       '200':
 *         description: Ruta actualizada
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data: { $ref: '#/components/schemas/Itinerary' }
 *       '400':
 *         description: Id inválido o falta X-Anonymous-Id
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '401':
 *         description: Token inválido o vencido
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '404':
 *         description: Ruta o parada no encontrada
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
itinerariesRouter.delete(
  '/itineraries/:id/stops/:placeId',
  ...actorAccess,
  validate({ params: stopParamsSchema }),
  deleteStop,
);

/**
 * @openapi
 * /itineraries/{id}/stops/{placeId}/replacements:
 *   get:
 *     tags: [Itineraries]
 *     summary: Sugiere reemplazos para una parada
 *     description: >
 *       Hasta 5 lugares publicados, de una categoría similar, cercanos (radio del plan o
 *       3 km) y abiertos en la ventana del plan, que no estén ya en la ruta. No modifica la
 *       ruta. Si no hay ninguno responde 200 con `candidates: []` y un mensaje.
 *     security: [{}, { bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *       - { in: path, name: placeId, required: true, schema: { type: string } }
 *       - in: header
 *         name: X-Anonymous-Id
 *         schema: { type: string, format: uuid }
 *     responses:
 *       '200':
 *         description: Candidatos de reemplazo (posiblemente vacío)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data:
 *                   type: object
 *                   properties:
 *                     candidates:
 *                       type: array
 *                       items: { $ref: '#/components/schemas/ReplacementCandidate' }
 *                     message: { type: string }
 *       '400':
 *         description: Id inválido o falta X-Anonymous-Id
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '401':
 *         description: Token inválido o vencido
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '404':
 *         description: Ruta o parada no encontrada
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
itinerariesRouter.get(
  '/itineraries/:id/stops/:placeId/replacements',
  ...actorAccess,
  validate({ params: stopParamsSchema }),
  getReplacements,
);

/**
 * @openapi
 * /itineraries/{id}/stops/{placeId}/replace:
 *   post:
 *     tags: [Itineraries]
 *     summary: Reemplaza una parada por otro lugar
 *     description: >
 *       Sustituye en la misma posición y recalcula la ruta. Revalida que el nuevo lugar sea
 *       similar, cercano, esté abierto en la ventana y no esté ya en la ruta; si no, 409 y la
 *       ruta no cambia.
 *     security: [{}, { bearerAuth: [] }]
 *     parameters:
 *       - { in: path, name: id, required: true, schema: { type: string } }
 *       - { in: path, name: placeId, required: true, schema: { type: string } }
 *       - in: header
 *         name: X-Anonymous-Id
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [newPlaceId]
 *             properties:
 *               newPlaceId: { type: string }
 *     responses:
 *       '200':
 *         description: Ruta con el reemplazo aplicado
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 data: { $ref: '#/components/schemas/Itinerary' }
 *       '400':
 *         description: Datos inválidos o falta X-Anonymous-Id
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '401':
 *         description: Token inválido o vencido
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '404':
 *         description: Ruta o parada no encontrada
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 *       '409':
 *         description: El lugar no es un reemplazo válido
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
itinerariesRouter.post(
  '/itineraries/:id/stops/:placeId/replace',
  ...actorAccess,
  validate({ params: stopParamsSchema, body: replaceStopSchema }),
  postReplacement,
);
