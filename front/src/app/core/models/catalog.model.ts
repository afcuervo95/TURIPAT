/** Categoría pública del catálogo (`GET /api/v1/categories`): los intereses del turista (RF-05). */
export interface CatalogCategory {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly description: string | null;
  readonly icon: string | null;
  readonly appliesTo: readonly ('heritage' | 'business')[];
  readonly sortOrder: number;
}
