import { OpeningDay, OpeningException } from '@core/models/place.model';
import { formatWeekHours, openingStatus } from './opening-hours';

/** Horario típico de los mockups: lunes a sábado de 9:00 a. m. a 6:00 p. m. */
const TYPICAL: readonly OpeningDay[] = [
  { weekday: 1, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
  { weekday: 2, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
  { weekday: 3, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
  { weekday: 4, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
  { weekday: 5, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
  { weekday: 6, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
  { weekday: 7, slots: [] },
];

/** Sábado 21 de noviembre de 2026 (fecha fija para no depender del reloj). */
const saturday = (hour: number, minute = 0): Date => new Date(2026, 10, 21, hour, minute);
/** Domingo 22 de noviembre de 2026. */
const sunday = (hour: number): Date => new Date(2026, 10, 22, hour);

describe('openingStatus', () => {
  it('abierto: indica hasta cuándo', () => {
    expect(openingStatus(TYPICAL, [], saturday(10))).toEqual({
      open: true,
      label: 'Abierto hasta las 6:00 p. m.',
    });
  });

  it('antes de abrir: indica cuándo abre', () => {
    expect(openingStatus(TYPICAL, [], saturday(8))).toEqual({
      open: false,
      label: 'Cerrado · abre a las 9:00 a. m.',
    });
  });

  it('después de cerrar: cerrado por hoy', () => {
    expect(openingStatus(TYPICAL, [], saturday(19))).toEqual({
      open: false,
      label: 'Cerrado hoy',
    });
  });

  it('a la hora exacta de cierre ya cerró', () => {
    expect(openingStatus(TYPICAL, [], saturday(18)).open).toBe(false);
  });

  it('día sin franjas: cerrado hoy', () => {
    expect(openingStatus(TYPICAL, [], sunday(10))).toEqual({ open: false, label: 'Cerrado hoy' });
  });

  it('la excepción cerrada manda sobre el horario semanal', () => {
    const exceptions: readonly OpeningException[] = [{ date: '2026-11-21', closed: true }];

    expect(openingStatus(TYPICAL, exceptions, saturday(10))).toEqual({
      open: false,
      label: 'Cerrado hoy',
    });
  });

  it('la excepción con franjas cambia el cierre', () => {
    const exceptions: readonly OpeningException[] = [
      { date: '2026-11-21', slots: [{ opensAt: '10:00', closesAt: '14:00' }] },
    ];

    expect(openingStatus(TYPICAL, exceptions, saturday(11))).toEqual({
      open: true,
      label: 'Abierto hasta las 2:00 p. m.',
    });
  });
});

describe('formatWeekHours', () => {
  it('agrupa los días consecutivos con el mismo horario', () => {
    expect(formatWeekHours(TYPICAL)).toEqual([
      'Lun a sáb · 9:00 a. m. a 6:00 p. m.',
      'Dom · Cerrado',
    ]);
  });

  it('una sola línea cuando toda la semana abre igual', () => {
    const everyDay: readonly OpeningDay[] = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
      weekday,
      slots: [{ opensAt: '06:00', closesAt: '19:00' }],
    }));

    expect(formatWeekHours(everyDay)).toEqual(['Lun a dom · 6:00 a. m. a 7:00 p. m.']);
  });

  it('separa los días con horarios distintos', () => {
    const mixed: readonly OpeningDay[] = [
      { weekday: 1, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
      { weekday: 2, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
      { weekday: 3, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
      { weekday: 4, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
      { weekday: 5, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
      { weekday: 6, slots: [{ opensAt: '10:00', closesAt: '14:00' }] },
      { weekday: 7, slots: [] },
    ];

    expect(formatWeekHours(mixed)).toEqual([
      'Lun a vie · 9:00 a. m. a 6:00 p. m.',
      'Sáb · 10:00 a. m. a 2:00 p. m.',
      'Dom · Cerrado',
    ]);
  });

  it('dos días seguidos se leen con «y»', () => {
    const pair: readonly OpeningDay[] = [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
      weekday,
      slots: weekday <= 2 ? [{ opensAt: '09:00', closesAt: '18:00' }] : [],
    }));

    expect(formatWeekHours(pair)).toEqual([
      'Lun y mar · 9:00 a. m. a 6:00 p. m.',
      'Mié a dom · Cerrado',
    ]);
  });
});
