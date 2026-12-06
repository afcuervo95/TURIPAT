import { describe, expect, it } from 'vitest';
import type { Place } from '../../places/places.model';
import { canCompleteVisit, isOpenDuring, isoWeekday } from './opening-hours';

type Hours = Pick<Place, 'openingHours' | 'exceptions'>;

// 2026-12-05 es sábado (6); 2026-12-06 es domingo (7); 2026-12-07 es lunes (1).
const SATURDAY = '2026-12-05';

const weekday = (day: number, ...slots: Array<[string, string]>): Hours['openingHours'][number] => ({
  weekday: day,
  slots: slots.map(([opensAt, closesAt]) => ({ opensAt, closesAt })),
});

describe('isoWeekday', () => {
  it('numera lunes=1 … domingo=7', () => {
    expect(isoWeekday('2026-12-07')).toBe(1);
    expect(isoWeekday(SATURDAY)).toBe(6);
    expect(isoWeekday('2026-12-06')).toBe(7);
  });
});

describe('isOpenDuring', () => {
  const place: Hours = { openingHours: [weekday(6, ['09:00', '17:00'])] };

  it('abierto cuando la ventana cae dentro o cruza el horario', () => {
    expect(isOpenDuring(place, SATURDAY, '10:00', '16:00')).toBe(true);
    expect(isOpenDuring(place, SATURDAY, '07:00', '10:00')).toBe(true);
    expect(isOpenDuring(place, SATURDAY, '16:00', '20:00')).toBe(true);
  });

  it('cerrado cuando la ventana queda fuera del horario', () => {
    expect(isOpenDuring(place, SATURDAY, '06:00', '09:00')).toBe(false);
    expect(isOpenDuring(place, SATURDAY, '17:00', '20:00')).toBe(false);
  });

  it('cerrado un día sin tramos o sin entrada', () => {
    expect(isOpenDuring(place, '2026-12-06', '10:00', '16:00')).toBe(false);
    expect(
      isOpenDuring({ openingHours: [{ weekday: 6, slots: [] }] }, SATURDAY, '10:00', '16:00'),
    ).toBe(false);
  });

  it('jornada partida: abierto solo en los tramos, no en el descanso', () => {
    const split: Hours = {
      openingHours: [weekday(6, ['08:00', '12:00'], ['14:00', '18:00'])],
    };

    expect(isOpenDuring(split, SATURDAY, '12:00', '14:00')).toBe(false);
    expect(isOpenDuring(split, SATURDAY, '11:00', '15:00')).toBe(true);
  });

  it('una excepción cerrada de esa fecha gana sobre el horario semanal', () => {
    const closed: Hours = { ...place, exceptions: [{ date: SATURDAY, closed: true }] };

    expect(isOpenDuring(closed, SATURDAY, '10:00', '16:00')).toBe(false);
    expect(isOpenDuring(closed, '2026-12-12', '10:00', '16:00')).toBe(true);
  });

  it('una excepción con tramos reemplaza el horario de esa fecha', () => {
    const special: Hours = {
      ...place,
      exceptions: [{ date: SATURDAY, slots: [{ opensAt: '18:00', closesAt: '22:00' }] }],
    };

    expect(isOpenDuring(special, SATURDAY, '10:00', '16:00')).toBe(false);
    expect(isOpenDuring(special, SATURDAY, '19:00', '21:00')).toBe(true);
  });
});

describe('canCompleteVisit', () => {
  const continuous: Hours = { openingHours: [weekday(6, ['09:00', '17:00'])] };

  it('requiere que la llegada y la visita completa caigan dentro del tramo y la ventana', () => {
    expect(canCompleteVisit(continuous, SATURDAY, '10:00', 45, '11:00')).toBe(true);
    expect(canCompleteVisit(continuous, SATURDAY, '08:59', 30, '12:00')).toBe(false);
    expect(canCompleteVisit(continuous, SATURDAY, '16:30', 31, '18:00')).toBe(false);
    expect(canCompleteVisit(continuous, SATURDAY, '10:00', 61, '11:00')).toBe(false);
  });

  it('permite terminar justo al cierre, pero no cruzar la pausa de una jornada partida', () => {
    const split: Hours = { openingHours: [weekday(6, ['08:00', '12:00'], ['14:00', '18:00'])] };

    expect(canCompleteVisit(split, SATURDAY, '11:30', 30, '12:00')).toBe(true);
    expect(canCompleteVisit(split, SATURDAY, '11:30', 31, '15:00')).toBe(false);
    expect(canCompleteVisit(split, SATURDAY, '13:00', 30, '15:00')).toBe(false);
    expect(canCompleteVisit(split, SATURDAY, '14:00', 30, '15:00')).toBe(true);
  });

  it('la excepción del día reemplaza el horario semanal', () => {
    const exceptional: Hours = {
      ...continuous,
      exceptions: [{ date: SATURDAY, slots: [{ opensAt: '12:00', closesAt: '13:00' }] }],
    };
    const closed: Hours = { ...continuous, exceptions: [{ date: SATURDAY, closed: true }] };

    expect(canCompleteVisit(exceptional, SATURDAY, '10:00', 30, '16:00')).toBe(false);
    expect(canCompleteVisit(exceptional, SATURDAY, '12:00', 60, '16:00')).toBe(true);
    expect(canCompleteVisit(closed, SATURDAY, '10:00', 30, '16:00')).toBe(false);
  });
});
