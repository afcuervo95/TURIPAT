/** Punto GeoJSON tal como se guarda en Mongo: el orden es [longitud, latitud]. */
export interface GeoJsonPoint {
  type: 'Point';
  coordinates: [number, number];
}

/** Coordenadas del API (`latitude`/`longitude`) → GeoJSON. */
export const toGeoPoint = (location: { latitude: number; longitude: number }): GeoJsonPoint => ({
  type: 'Point',
  coordinates: [location.longitude, location.latitude],
});

/** GeoJSON → coordenadas del API. */
export const toLatLng = (point: GeoJsonPoint): { latitude: number; longitude: number } => ({
  latitude: point.coordinates[1],
  longitude: point.coordinates[0],
});
