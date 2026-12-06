import { formatDuration, formatTime12h, minutesBetween, parseTime } from './time';

describe('time', () => {
  it('convierte «HH:mm» a minutos y rechaza formatos inválidos', () => {
    expect(parseTime('10:30')).toBe(630);
    expect(parseTime('00:00')).toBe(0);
    expect(parseTime('24:00')).toBeNull();
    expect(parseTime('9:00')).toBeNull();
    expect(parseTime('')).toBeNull();
  });

  it('calcula minutos entre dos horas', () => {
    expect(minutesBetween('10:00', '16:00')).toBe(360);
    expect(minutesBetween('16:00', '10:00')).toBe(-360);
    expect(minutesBetween('x', '10:00')).toBeNull();
  });

  it('formatea en 12 h como en Colombia', () => {
    expect(formatTime12h('10:00')).toBe('10:00 a. m.');
    expect(formatTime12h('16:05')).toBe('4:05 p. m.');
    expect(formatTime12h('00:15')).toBe('12:15 a. m.');
    expect(formatTime12h('12:00')).toBe('12:00 p. m.');
  });

  it('formatea duraciones', () => {
    expect(formatDuration(220)).toBe('3 h 40 min');
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(360)).toBe('6 h');
  });
});
