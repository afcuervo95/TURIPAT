/** Coordenadas como las usa la API (`latitude`/`longitude`). */
export interface LatLng {
  readonly latitude: number;
  readonly longitude: number;
}

/** Categoría con su nombre, tal como viene en las paradas y en los reemplazos. */
export interface CategoryRef {
  readonly id: string;
  readonly name: string;
}

/**
 * Fila del historial de rutas (`GET /api/v1/itineraries`): lo justo para listar, sin las paradas.
 * Fechas y horas como las manda el back: `date` en `AAAA-MM-DD`, horas en `HH:mm`, `savedAt` ISO.
 */
export interface ItinerarySummary {
  readonly id: string;
  readonly clientId: string;
  /** Nombre que el turista le puso a la ruta; `null` si no tiene. */
  readonly title: string | null;
  readonly date: string;
  readonly startTime: string;
  readonly endTime: string;
  /** Número de paradas. */
  readonly stops: number;
  readonly durationMinutes: number;
  readonly distanceM: number;
  readonly savedAt: string | null;
}

/** Parada de una ruta guardada, en el orden de visita (`sortOrder` empieza en 1). */
export interface ItineraryStopDetail {
  readonly sortOrder: number;
  readonly placeId: string;
  readonly name: string;
  readonly location: LatLng;
  readonly categoryIds: readonly string[];
  /** Mismas categorías de `categoryIds`, con nombre (puede faltar en back anteriores a #26). */
  readonly categories?: readonly CategoryRef[];
  /** Hora estimada de llegada `HH:mm`. */
  readonly arrivalTime: string | null;
  /** Tiempo de visita. */
  readonly durationMinutes: number;
  /** Traslado a pie desde la parada anterior. */
  readonly travelMinutes: number;
  /** Distancia desde la parada anterior. */
  readonly distanceM: number;
}

/** Totales reales de la ruta: `durationMinutes` = visitas + traslados. */
export interface ItineraryTotals {
  readonly stops: number;
  readonly distanceM: number;
  readonly durationMinutes: number;
  readonly travelMinutes?: number;
}

/** Ruta completa (`GET /api/v1/itineraries/:id`): todo lo necesario para el mapa. */
export interface ItineraryDetail {
  readonly id: string;
  readonly clientId: string;
  readonly title: string | null;
  readonly status: string;
  readonly parameters: {
    readonly date: string;
    readonly startTime: string;
    readonly endTime: string;
    readonly durationMinutes: number;
    readonly interests: readonly string[];
    readonly originLocation: LatLng | null;
  };
  readonly stops: readonly ItineraryStopDetail[];
  readonly totals: ItineraryTotals;
  /** `true` solo si el orden actual lo calculó «Optimizar ruta». */
  readonly optimizedByTsp: boolean;
  readonly optimizedAt?: string | null;
  readonly savedAt: string | null;
}

/** Lugar parecido para reemplazar una parada (`GET …/stops/:placeId/replacements`). */
export interface ReplacementCandidate {
  readonly placeId: string;
  readonly name: string;
  readonly location: LatLng;
  readonly categoryIds: readonly string[];
  readonly categories?: readonly CategoryRef[];
  readonly averageVisitMinutes: number;
  /** Distancia a la parada que se reemplaza. */
  readonly distanceM: number;
}

export interface ReplacementSuggestions {
  readonly candidates: readonly ReplacementCandidate[];
  /** Explicación cuando no hay candidatos. */
  readonly message?: string;
}

/** Lo que el turista elige para armar la ruta (T03): ventana horaria e intereses (ids de categoría). */
export interface RoutePlanRequest {
  readonly startTime: string;
  readonly endTime: string;
  readonly interests: readonly string[];
  readonly originLocation?: LatLng;
}

/** Una de las dos rutas sugeridas (T04): «A» cercana y «B» menos concurrida. */
export interface RouteOption {
  readonly key: 'A' | 'B';
  readonly label: string;
  readonly summary: string;
  readonly quietPlacesCount: number;
  readonly totals: ItineraryTotals;
  readonly stops: readonly ItineraryStopDetail[];
}

/** Respuesta de `POST /itineraries/suggest`: el día lo pone el servidor (hoy en Bogotá). */
export interface RouteSuggestions {
  readonly parameters: {
    readonly date: string;
    readonly startTime: string;
    readonly endTime: string;
    readonly interests: readonly string[];
    readonly originLocation?: LatLng;
  };
  readonly options: readonly [RouteOption, RouteOption];
}

/** Cuerpo de `POST /itineraries` (upsert por `clientId`). */
export interface SaveItineraryRequest {
  readonly clientId: string;
  readonly title?: string | null;
  readonly parameters: {
    readonly date: string;
    readonly startTime: string;
    readonly endTime: string;
    readonly interests?: readonly string[];
    readonly originLocation?: LatLng;
  };
  readonly stops: readonly { readonly placeId: string }[];
}

/** «Cómo llegar» (`GET …/stops/:placeId/directions`): destino exacto y enlaces de navegación. */
export interface StopDirections {
  readonly placeId: string;
  readonly name: string;
  readonly destination: LatLng;
  readonly previous: LatLng | null;
  readonly links: {
    readonly googleMaps: string;
    readonly waze: string;
    readonly appleMaps: string;
  };
}
