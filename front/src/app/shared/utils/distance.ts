const EARTH_RADIUS_METERS = 6_371_000;

interface LatLng {
  readonly latitude: number;
  readonly longitude: number;
}

/** Distancia en metros entre dos puntos (fórmula de Haversine). */
export function distanceInMeters(from: LatLng, to: LatLng): number {
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const deltaLat = toRadians(to.latitude - from.latitude);
  const deltaLng = toRadians(to.longitude - from.longitude);
  const haversine =
    Math.sin(deltaLat / 2) ** 2 +
    Math.cos(toRadians(from.latitude)) *
      Math.cos(toRadians(to.latitude)) *
      Math.sin(deltaLng / 2) ** 2;

  return Math.round(
    EARTH_RADIUS_METERS * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine)),
  );
}

/** Formatea una distancia: «350 m» o «1,2 km». */
export function formatDistance(meters: number): string {
  return meters < 1000
    ? `${Math.round(meters / 10) * 10} m`
    : `${(meters / 1000).toLocaleString('es-CO', { maximumFractionDigits: 1 })} km`;
}
