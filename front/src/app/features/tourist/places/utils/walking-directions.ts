/**
 * Enlace de Google Maps a pie hacia un destino (RF-11): es el mismo formato que arma el back
 * para «Cómo llegar» en la vista de ruta, solo que aquí el destino es un texto (la dirección
 * de la ficha) porque la ficha pública no trae coordenadas.
 */
export function walkingDirectionsUrl(destination: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=walking`;
}
