/** Punto geográfico en grados decimales. */
export interface GeoPoint {
  readonly latitude: number;
  readonly longitude: number;
}

/**
 * Estado de la ubicación del usuario.
 * - `idle`: aún no se ha pedido.
 * - `locating`: buscando la posición.
 * - `ready`: hay posición disponible.
 * - `denied`: el usuario o el navegador bloquearon el permiso.
 * - `unavailable`: el dispositivo no pudo calcular la posición.
 * - `timeout`: tardó demasiado.
 * - `unsupported`: el navegador no tiene geolocalización o no es un contexto seguro (HTTPS).
 */
export type LocationStatus =
  'idle' | 'locating' | 'ready' | 'denied' | 'unavailable' | 'timeout' | 'unsupported';

/** Estado del permiso según la Permissions API (`unknown` si el navegador no la soporta). */
export type LocationPermission = 'granted' | 'denied' | 'prompt' | 'unknown';
