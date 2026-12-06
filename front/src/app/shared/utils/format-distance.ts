/**
 * Formatea una distancia en metros al estilo «600 m» o «4,2 km»
 * (español de Colombia: coma decimal).
 */
export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${meters} m`;
  }
  const km = (meters / 1000).toFixed(1).replace('.', ',');
  return `${km} km`;
}
