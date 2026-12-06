import { z } from 'zod';
import { objectIdSchema } from '../../common/schemas/object-id';

/** Primera rebanada pública: lista promociones de un único lugar. */
export const listPromotionsQuerySchema = z.object({
  placeId: objectIdSchema,
});

export type ListPromotionsQuery = z.infer<typeof listPromotionsQuerySchema>;
