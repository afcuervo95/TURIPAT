import { z } from 'zod';

const placeKindSchema = z.enum(['heritage', 'business']);

const appliesToSchema = z
  .array(placeKindSchema)
  .min(1, 'Indica al menos un tipo de lugar')
  .refine((kinds) => new Set(kinds).size === kinds.length, 'No repitas tipos de lugar');

const nameSchema = z.string().trim().min(1).max(80);
const descriptionSchema = z.string().trim().max(300);
const iconSchema = z.string().trim().max(2048).nullable();
const sortOrderSchema = z.number().int().min(0);

/** El código es único y **no cambia** después de crearlo: por eso solo existe aquí. */
export const createCategorySchema = z
  .object({
    code: z
      .string()
      .trim()
      .min(1)
      .max(60)
      .regex(/^[a-z0-9-]+$/, 'Solo minúsculas, números y guiones'),
    name: nameSchema,
    description: descriptionSchema.optional(),
    icon: iconSchema.optional(),
    appliesTo: appliesToSchema,
    sortOrder: sortOrderSchema.optional(),
    active: z.boolean().default(true),
  })
  .strict();

/** `.strict()` rechaza `code` (y cualquier campo desconocido) con 400. */
export const updateCategorySchema = z
  .object({
    name: nameSchema,
    description: descriptionSchema,
    icon: iconSchema,
    appliesTo: appliesToSchema,
    sortOrder: sortOrderSchema,
    active: z.boolean(),
  })
  .partial()
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, 'Envía al menos un campo para actualizar');

export const listCategoriesQuerySchema = z.object({
  appliesTo: placeKindSchema.optional(),
});

export type CreateCategoryInput = z.infer<typeof createCategorySchema>;
export type UpdateCategoryInput = z.infer<typeof updateCategorySchema>;
export type ListCategoriesQuery = z.infer<typeof listCategoriesQuerySchema>;
