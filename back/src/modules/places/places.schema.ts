import { z } from 'zod';
import { objectIdSchema } from '../../common/schemas/object-id';
import { paginationQuerySchema } from '../../common/schemas/pagination';
import {
  businessDateSchema as businessDate,
  clockTimeSchema as clockTime,
  latLngSchema as locationSchema,
} from '../../common/schemas/time-geo';

const slotSchema = z
  .object({ opensAt: clockTime, closesAt: clockTime })
  .refine((slot) => slot.opensAt < slot.closesAt, 'La hora de apertura debe ser anterior al cierre');

const slotsSchema = z.array(slotSchema).max(6);

const openingHoursSchema = z
  .array(z.object({ weekday: z.number().int().min(1).max(7), slots: slotsSchema.optional() }))
  .max(7)
  .refine(
    (days) => new Set(days.map((day) => day.weekday)).size === days.length,
    'No repitas días de la semana',
  );

const exceptionsSchema = z
  .array(z.object({ date: businessDate, closed: z.boolean().optional(), slots: slotsSchema.optional() }))
  .max(366);

const photosSchema = z
  .array(
    z.object({
      url: z
        .string()
        .trim()
        .max(2048)
        .refine((url) => /^https?:\/\//i.test(url), 'La URL debe empezar por http:// o https://'),
      alt: z.string().trim().max(200).optional(),
      sortOrder: z.number().int().min(0).optional(),
      credit: z.string().trim().max(200).optional(),
    }),
  )
  .max(20);

const addressSchema = z.object({
  line: z.string().trim().min(1).max(200),
  city: z.string().trim().min(1).max(100),
  state: z.string().trim().max(100).optional(),
  country: z.string().trim().max(100).optional(),
  reference: z.string().trim().max(200).optional(),
});

const contactSchema = z
  .object({
    phone: z.string().trim().max(20).optional(),
    whatsapp: z.string().trim().max(20).optional(),
    website: z.string().trim().max(2048).optional(),
  })
  .nullable();

const placeFields = {
  name: z.string().trim().min(1).max(160),
  shortDescription: z.string().trim().min(1).max(160),
  culturalDescription: z.string().trim().max(5000),
  address: addressSchema,
  location: locationSchema,
  categoryIds: z.array(objectIdSchema).min(1, 'Indica al menos una categoría').max(10),
  photos: photosSchema,
  openingHours: openingHoursSchema,
  exceptions: exceptionsSchema,
  averageVisitMinutes: z.number().int().min(0).max(600),
  contact: contactSchema,
};

/**
 * Alta de un sitio patrimonial. Mismos datos que un negocio (fotos, horarios, ubicación,
 * categorías, tiempo de visita), pero sin dueño ni QR.
 */
export const createHeritageSiteSchema = z
  .object({
    name: placeFields.name,
    shortDescription: placeFields.shortDescription,
    culturalDescription: placeFields.culturalDescription.optional(),
    address: placeFields.address,
    location: placeFields.location,
    categoryIds: placeFields.categoryIds,
    photos: placeFields.photos.optional(),
    openingHours: placeFields.openingHours,
    exceptions: placeFields.exceptions.optional(),
    averageVisitMinutes: placeFields.averageVisitMinutes,
    contact: placeFields.contact.optional(),
    status: z.enum(['draft', 'published']).default('draft'),
  })
  .strict();

/** Edición parcial. El estado se cambia solo con publish/unpublish. */
export const updateHeritageSiteSchema = z
  .object(placeFields)
  .partial()
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, 'Envía al menos un campo para actualizar');

export const listHeritageSitesQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['draft', 'published', 'paused', 'archived']).optional(),
});

/** La historia del local es más corta que la de un sitio: los mockups 23/24/36 topan en 600. */
const storySchema = z.string().trim().max(600, 'La historia no puede superar 600 caracteres');

/**
 * Alta del local por parte del comerciante.
 *
 * Mismos campos que un sitio patrimonial salvo el estado: el local siempre nace en
 * `draft` y el dueño sale de la sesión, no del cuerpo de la petición.
 */
export const createBusinessPlaceSchema = z
  .object({
    name: placeFields.name,
    shortDescription: placeFields.shortDescription,
    culturalDescription: storySchema.optional(),
    address: placeFields.address,
    location: placeFields.location,
    categoryIds: placeFields.categoryIds,
    photos: placeFields.photos.optional(),
    openingHours: placeFields.openingHours,
    exceptions: placeFields.exceptions.optional(),
    averageVisitMinutes: placeFields.averageVisitMinutes,
    contact: placeFields.contact.optional(),
  })
  .strict();

export type CreateHeritageSiteInput = z.infer<typeof createHeritageSiteSchema>;
export type CreateBusinessPlaceInput = z.infer<typeof createBusinessPlaceSchema>;


/**
 * Edición del local propio: los campos de la pantalla "Mi negocio" (mockups 23/24/36).
 * Sin `photos` ni `status`: las fotos son su propio PR y el estado no se cambia aquí.
 */
export const updateBusinessPlaceSchema = z
  .object({
    name: placeFields.name,
    shortDescription: placeFields.shortDescription,
    culturalDescription: storySchema,
    address: placeFields.address,
    location: placeFields.location,
    categoryIds: placeFields.categoryIds,
    openingHours: placeFields.openingHours,
    exceptions: placeFields.exceptions,
    averageVisitMinutes: placeFields.averageVisitMinutes,
    contact: placeFields.contact,
  })
  .partial()
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, 'Envía al menos un campo para actualizar');

export type UpdateBusinessPlaceInput = z.infer<typeof updateBusinessPlaceSchema>;
export type UpdateHeritageSiteInput = z.infer<typeof updateHeritageSiteSchema>;
export type ListHeritageSitesQuery = z.infer<typeof listHeritageSitesQuerySchema>;

/**
 * URL de una foto del local. El servicio comprueba que pertenezca a las fotos actuales:
 * el schema solo garantiza que sea una cadena con forma de URL http(s).
 */
export const deletePlacePhotoSchema = z
  .object({
    url: z
      .string()
      .trim()
      .min(1)
      .max(2048)
      .refine((value) => /^https?:\/\//i.test(value), 'La URL debe empezar por http:// o https://'),
  })
  .strict();

/**
 * Reorden de fotos: exactamente las URLs actuales, sin duplicados, en el orden deseado.
 * El tope es 8 porque un local no puede tener más fotos (S4).
 */
export const reorderPlacePhotosSchema = z
  .object({
    urls: z
      .array(
        z
          .string()
          .trim()
          .min(1)
          .max(2048)
          .refine((value) => /^https?:\/\//i.test(value), 'La URL debe empezar por http:// o https://'),
      )
      .max(8),
  })
  .strict();

export type DeletePlacePhotoInput = z.infer<typeof deletePlacePhotoSchema>;
export type ReorderPlacePhotosInput = z.infer<typeof reorderPlacePhotosSchema>;

/** Radio de búsqueda por defecto (contrato §5.2). */
export const DEFAULT_RADIUS_M = 5000;

/**
 * Ubicación del usuario como `lng,lat` (contrato §1.2). El orden importa:
 * longitud primero, que es el error número uno al integrar mapas.
 */
const nearSchema = z
  .string()
  .trim()
  .regex(/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/, 'Formato esperado: lng,lat (ej. -75.5636,6.2442)')
  .transform((value, ctx) => {
    const [lng, lat] = value.split(',').map((part) => Number(part)) as [number, number];
    if (lng < -180 || lng > 180) {
      ctx.addIssue({ code: 'custom', message: 'lng fuera de rango [-180, 180]' });
      return z.NEVER;
    }
    if (lat < -90 || lat > 90) {
      ctx.addIssue({ code: 'custom', message: 'lat fuera de rango [-90, 90]' });
      return z.NEVER;
    }
    return { lng, lat };
  });

/**
 * Query de `GET /places` (contrato §5.2, primera rebanada): `near`, `radiusM`
 * y paginación. `radiusM` requiere `near` (no tiene sentido sin ubicación).
 */
export const listPlacesQuerySchema = paginationQuerySchema
  .extend({
    near: nearSchema.optional(),
    radiusM: z.coerce
      .number()
      .int('radiusM debe ser un número entero')
      .min(1, 'radiusM debe ser ≥ 1')
      .max(50_000, 'radiusM no puede superar 50000')
      .optional(),
  })
  .superRefine((value, ctx) => {
    if (value.radiusM !== undefined && value.near === undefined) {
      ctx.addIssue({ code: 'custom', path: ['radiusM'], message: 'radiusM requiere near' });
    }
  });

export type ListPlacesQuery = z.infer<typeof listPlacesQuerySchema>;
export type NearPoint = NonNullable<ListPlacesQuery['near']>;
