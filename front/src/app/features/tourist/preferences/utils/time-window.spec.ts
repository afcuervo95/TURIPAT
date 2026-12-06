import { toMinutes, windowError, windowMinutes } from './time-window';

describe('time-window', () => {
  it('convierte HH:mm a minutos y rechaza lo que no es una hora', () => {
    expect(toMinutes('09:30')).toBe(570);
    expect(toMinutes('24:00')).toBeNull();
    expect(toMinutes('')).toBeNull();
  });

  it('mide la ventana', () => {
    expect(windowMinutes('09:00', '15:00')).toBe(360);
    expect(windowMinutes('9', '15:00')).toBeNull();
  });

  it('aplica las reglas del back: fin después del inicio y máximo 12 h', () => {
    expect(windowError('09:00', '15:00')).toBeNull();
    expect(windowError('07:00', '19:00')).toBeNull();
    expect(windowError('15:00', '09:00')).toMatch(/después/);
    expect(windowError('09:00', '09:00')).toMatch(/después/);
    expect(windowError('06:00', '19:00')).toMatch(/12 horas/);
    expect(windowError('', '15:00')).toMatch(/Elige/);
  });
});
