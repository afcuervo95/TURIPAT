import { z } from 'zod';
import { objectIdSchema } from '../../common/schemas/object-id';
import {
  businessDateSchema,
  clockTimeSchema,
  latLngSchema,
  toMinutes,
} from '../../common/schemas/time-geo';

/** RF-05 y RF-06: como máximo 10 paradas y 12 h por día. */
export const MAX_STOPS = 10;
export const MAX_WINDOW_MINUTES = 12 * 60;
export const MAX_TITLE_LENGTH = 80;

const uniqueIds = (ids: string[]) => new Set(ids).size === ids.length;
const uniqueObjectIds = (ids: string[]) => new Set(ids.map((id) => id.toLowerCase())).size === ids.length;

const suggestionParametersSchema = z
  .object({
    startTime: clockTimeSchema,
    endTime: clockTimeSchema,
    interests: z
      .array(objectIdSchema)
      .min(1, 'Selecciona al menos un interés')
      .max(20)
      .refine(uniqueObjectIds, 'No repitas intereses'),
    originLocation: latLngSchema.strict().optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const window = toMinutes(value.endTime) - toMinutes(value.startTime);
    if (window <= 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['endTime'],
        message: 'La hora final debe ser posterior a la inicial',
      });
    } else if (window > MAX_WINDOW_MINUTES) {
      ctx.addIssue({
        code: 'custom',
        path: ['endTime'],
        message: 'El rango horario no puede superar 12 horas',
      });
    }
  });

/** Request público y efímero para generar las dos opciones de T04. */
export const suggestItinerarySchema = z.object({ parameters: suggestionParametersSchema }).strict();

const parametersSchema = z
  .object({
    date: businessDateSchema,
    startTime: clockTimeSchema,
    endTime: clockTimeSchema,
    interests: z.array(objectIdSchema).max(20).optional(),
    originLocation: latLngSchema.optional(),
    maxRadiusM: z.number().int().min(1).max(100_000).optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const window = toMinutes(value.endTime) - toMinutes(value.startTime);
    if (window <= 0) {
      ctx.addIssue({ code: 'custom', path: ['endTime'], message: 'La hora final debe ser posterior a la inicial' });
    } else if (window > MAX_WINDOW_MINUTES) {
      ctx.addIssue({ code: 'custom', path: ['endTime'], message: 'El rango horario no puede superar 12 horas' });
    }
  });

/**
 * Guardar una ruta. El cliente envía la ventana horaria y las paradas **en el orden
 * elegido**; nombre, ubicación, duración de visita y todos los tiempos los calcula el servidor.
 */
export const saveItinerarySchema = z
  .object({
    clientId: z.string().trim().min(8).max(64),
    // Nombre que el turista le pone a la ruta. Omitido conserva el actual; `null` lo borra.
    title: z.string().trim().min(1).max(MAX_TITLE_LENGTH).nullable().optional(),
    parameters: parametersSchema,
    stops: z
      .array(z.object({ placeId: objectIdSchema }).strict())
      .min(1, 'La ruta necesita al menos una parada')
      .max(MAX_STOPS, `Máximo ${MAX_STOPS} paradas por ruta`),
  })
  .strict()
  .refine((value) => uniqueIds(value.stops.map((stop) => stop.placeId)), {
    path: ['stops'],
    message: 'No repitas lugares en la ruta',
  });

/** Nuevo orden manual: la lista completa de `placeId` en el orden deseado. */
export const reorderStopsSchema = z
  .object({
    placeIds: z
      .array(objectIdSchema)
      .min(1)
      .max(MAX_STOPS)
      .refine(uniqueIds, 'No repitas lugares'),
  })
  .strict();

/** Parámetros de ruta de una parada concreta: `/itineraries/:id/stops/:placeId`. */
export const stopParamsSchema = z.object({ id: objectIdSchema, placeId: objectIdSchema });

export const replaceStopSchema = z.object({ newPlaceId: objectIdSchema }).strict();

export type SuggestItineraryInput = z.infer<typeof suggestItinerarySchema>;
export type ReplaceStopInput = z.infer<typeof replaceStopSchema>;
export type SaveItineraryInput = z.infer<typeof saveItinerarySchema>;
export type ReorderStopsInput = z.infer<typeof reorderStopsSchema>;
