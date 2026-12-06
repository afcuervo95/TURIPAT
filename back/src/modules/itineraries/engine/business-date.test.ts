import { describe, expect, it } from 'vitest';
import { getTodayInBogota } from './business-date';

describe('getTodayInBogota', () => {
  it('calcula el día de negocio antes y después de la medianoche de Bogotá', () => {
    expect(getTodayInBogota(new Date('2026-11-19T04:59:59.999Z'))).toBe('2026-11-18');
    expect(getTodayInBogota(new Date('2026-11-19T05:00:00.000Z'))).toBe('2026-11-19');
  });
});
