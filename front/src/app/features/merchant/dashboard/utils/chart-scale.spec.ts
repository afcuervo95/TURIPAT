import { chartScale, topDayIndexes } from './chart-scale';

describe('chartScale', () => {
  it('con 40 visitas da el eje del mockup: 0, 10, 20, 30 y 40', () => {
    expect(chartScale(40)).toEqual({ step: 10, ceiling: 40, ticks: [0, 10, 20, 30, 40] });
  });

  it('sin visitas usa un eje de 0 a 4', () => {
    expect(chartScale(0)).toEqual({ step: 1, ceiling: 4, ticks: [0, 1, 2, 3, 4] });
  });

  it('con muy pocas visitas el paso sigue siendo entero (nunca 0,5)', () => {
    for (const max of [0, 1, 2, 3, 4]) {
      expect(chartScale(max).step).toBe(1);
      expect(chartScale(max).ticks.every(Number.isInteger)).toBe(true);
    }
    expect(chartScale(5).step).toBe(2);
  });

  it('redondea el paso hacia arriba para que el máximo siempre quepa', () => {
    expect(chartScale(31).ceiling).toBe(40);
    expect(chartScale(41).step).toBe(20);
    expect(chartScale(101).step).toBe(50);
    expect(chartScale(7).step).toBe(2);
  });

  it('el techo nunca queda por debajo del máximo', () => {
    for (const max of [1, 3, 9, 12, 25, 99, 100, 380, 1001, 5400]) {
      expect(chartScale(max).ceiling).toBeGreaterThanOrEqual(max);
    }
  });
});

describe('topDayIndexes', () => {
  it('marca las 3 barras más altas (Vie, Sáb y Dom en el mockup)', () => {
    expect([...topDayIndexes([14, 18, 12, 22, 31, 40, 28])].sort()).toEqual([4, 5, 6]);
  });

  it('ignora los días sin visitas', () => {
    expect([...topDayIndexes([0, 0, 5, 0, 0, 0, 0])]).toEqual([2]);
    expect(topDayIndexes([0, 0, 0, 0, 0, 0, 0]).size).toBe(0);
  });

  it('ante un empate gana el día más reciente', () => {
    expect([...topDayIndexes([9, 9, 9, 9, 1, 1, 1])].sort()).toEqual([1, 2, 3]);
  });
});
