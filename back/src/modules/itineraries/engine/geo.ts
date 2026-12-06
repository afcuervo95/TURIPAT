import type { GeoPoint } from '../../places/places.model';

const EARTH_RADIUS_M = 6_371_000;
const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

/** Distancia en metros entre dos puntos GeoJSON ([lng, lat]) por la fórmula de Haversine. */
export const haversineMeters = (a: GeoPoint, b: GeoPoint): number => {
  const [lng1, lat1] = a.coordinates;
  const [lng2, lat2] = b.coordinates;

  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLng / 2) ** 2;

  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
};
