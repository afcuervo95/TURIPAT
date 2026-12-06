/** Sobre de éxito del back: `{ success: true, data }`. */
export interface ApiResponse<T> {
  success: true;
  data: T;
}

/** Página de resultados del back: `{ items, pagination }`. `total` cuenta todo, sin paginar. */
export interface Page<T> {
  items: T[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

/** Error ya traducido por `errorInterceptor`; es lo que ven los componentes. */
export interface ApiError {
  status: number;
  code: string;
  message: string;
  /** Errores por campo (400 de validación), por ejemplo `{ email: ['Escribe un correo válido'] }`. */
  fieldErrors: Record<string, string[]>;
}
