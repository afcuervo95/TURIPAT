/** Tono de color con que se identifica un lugar en listas y tarjetas. */
export type PlaceTone = 'brand' | 'sea';

/** Datos mínimos para mostrar un lugar en una lista (sin lógica de negocio). */
export interface PlaceSummary {
  readonly id: string;
  readonly name: string;
  readonly category: string;
  readonly tone: PlaceTone;
  /** Distancia ya formateada («350 m»); `null` si no se conoce la ubicación. */
  readonly distanceLabel?: string | null;
  readonly lessCrowded?: boolean;
}
