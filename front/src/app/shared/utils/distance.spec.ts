import { distanceInMeters, formatDistance } from './distance';

describe('distance', () => {
  it('calcula la distancia entre dos puntos cercanos de Pereira', () => {
    const plaza = { latitude: 4.8143, longitude: -75.6946 };
    const museo = { latitude: 4.8155, longitude: -75.694 };
    const meters = distanceInMeters(plaza, museo);
    expect(meters).toBeGreaterThan(140);
    expect(meters).toBeLessThan(160);
  });

  it('da 0 para el mismo punto', () => {
    const point = { latitude: 4.81, longitude: -75.69 };
    expect(distanceInMeters(point, point)).toBe(0);
  });

  it('formatea metros redondeando a decenas y kilómetros con coma', () => {
    expect(formatDistance(347)).toBe('350 m');
    expect(formatDistance(1234)).toBe('1,2 km');
  });
});
