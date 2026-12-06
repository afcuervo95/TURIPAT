/** Escala del eje Y de la gráfica «Visitas por día»: siempre 5 marcas (0, 1×, 2×, 3×, 4× el paso). */
export interface ChartScale {
  /** Distancia entre marcas. */
  step: number;
  /** Valor de la marca más alta: 4 × paso. */
  ceiling: number;
  /** De 0 a `ceiling`. */
  ticks: number[];
}

const TICK_INTERVALS = 4;
const NICE_MULTIPLIERS = [1, 2, 5, 10] as const;

/**
 * Elige un paso «redondo» (1, 2, 5, 10, 20, 50, 100…) para que 4 pasos cubran el valor máximo.
 * Con 40 visitas da 0, 10, 20, 30, 40 (mockup M03); sin visitas, 0 a 4.
 */
export function chartScale(maxValue: number): ChartScale {
  // Las visitas son enteros: el paso nunca baja de 1 (el eje no puede mostrar 0,5 visitas).
  const raw = Math.max(maxValue, TICK_INTERVALS) / TICK_INTERVALS;
  const decade = 10 ** Math.floor(Math.log10(raw));
  const step =
    NICE_MULTIPLIERS.map((multiplier) => multiplier * decade).find(
      (candidate) => candidate >= raw,
    ) ?? 10 * decade;
  return {
    step,
    ceiling: step * TICK_INTERVALS,
    ticks: Array.from({ length: TICK_INTERVALS + 1 }, (_, index) => index * step),
  };
}

/**
 * Índices de las `count` barras más altas (solo con visitas), para resaltarlas con el degradado.
 * Ante empate gana el día más reciente.
 */
export function topDayIndexes(values: readonly number[], count = 3): Set<number> {
  return new Set(
    values
      .map((value, index) => ({ value, index }))
      .filter(({ value }) => value > 0)
      .sort((a, b) => b.value - a.value || b.index - a.index)
      .slice(0, count)
      .map(({ index }) => index),
  );
}
