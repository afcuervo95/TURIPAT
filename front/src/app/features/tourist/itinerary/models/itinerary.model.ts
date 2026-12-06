/** Parada de un itinerario (T05 · Mockup 08), lista para la vista. */
export interface ItineraryStop {
  /** Id del lugar en el back (`placeId`). */
  readonly id: string;
  readonly name: string;
  /** Nombre de la primera categoría del lugar; vacío si el back no la trae. */
  readonly category: string;
  readonly visitMinutes: number;
  /** Distancia a pie desde la parada anterior. */
  readonly distanceMeters: number;
  /** Traslado a pie desde la parada anterior. */
  readonly travelMinutes: number;
  /** Hora estimada de llegada `HH:mm`. */
  readonly arrivalTime: string | null;
  readonly lat: number;
  readonly lng: number;
  /** «Lugar tranquilo» (RF-25): sale de check-ins y cupones, no del tipo de negocio. */
  readonly quiet: boolean;
  /** Parada seleccionada en la vista (destino de «Cómo llegar»). */
  readonly selected: boolean;
}

/** Resumen del itinerario activo (T05 · Mockup 08). */
export interface ItinerarySummary {
  readonly title: string;
  readonly totalMinutes: number;
  readonly totalMeters: number;
  readonly stopCount: number;
  /** Paradas que caben en la lista sin deslizar («Desliza: 2 más»). */
  readonly pendingCount: number;
}

/** Aviso tras eliminar una parada (T06 · Mockup 09). */
export interface RemoveNotice {
  readonly removedName: string;
  readonly newTotalMinutes: number;
  readonly newTotalMeters: number;
}

/** Lugar sugerido como reemplazo (T06 · Mockup 09). */
export interface PlaceSuggestion {
  /** Id del lugar en el back (para aceptar el reemplazo). */
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly distanceMeters: number;
  readonly visitMinutes: number;
  /** El back solo sugiere lugares abiertos dentro del horario del plan. */
  readonly openInWindow: boolean;
}
