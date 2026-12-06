import { z } from 'zod';

export const MAX_PAGE_SIZE = 50;

/** Query de paginación compartida: `?page=1&limit=20` (límite máximo 50). */
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(20),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

/**
 * Página de resultados (contrato §1.3): `{ items, pagination }`.
 * Toda lista paginada del API usa esta forma.
 *
 * `total` son los elementos que cumplen los filtros de la consulta, **sin paginar**:
 * se calcula después de los filtros y antes de `page`/`limit`, así que puede ser mayor
 * que `items.length`. `totalPages` es `ceil(total/limit)` calculado en servidor, para
 * que el cliente sepa cuántas páginas hay sin recorrer la lista. Una página fuera de
 * rango devuelve `items: []` con el `total` real, nunca 404.
 */
export interface Page<T> {
  items: T[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export const buildPage = <T>(items: T[], total: number, { page, limit }: PaginationQuery): Page<T> => ({
  items,
  pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
});
