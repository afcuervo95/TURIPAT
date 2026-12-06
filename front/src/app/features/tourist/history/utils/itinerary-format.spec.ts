import { MOCK_ITINERARIES } from '@core/mocks/mock-itinerary.api';
import {
  formatDate,
  formatDistance,
  formatDuration,
  formatStops,
  itineraryTitle,
} from './itinerary-format';

describe('formato de las rutas del historial', () => {
  it('usa el título del turista o arma uno con la fecha', () => {
    const [withTitle, withoutTitle] = MOCK_ITINERARIES;

    expect(itineraryTitle(withTitle!)).toBe('Centro histórico');
    expect(itineraryTitle(withoutTitle!)).toBe('Ruta del 28 de noviembre');
  });

  it('lee la fecha como local, sin correrse un día por la zona horaria', () => {
    expect(formatDate('2026-12-01')).toBe('1 de diciembre');
    expect(formatDate('sin-fecha')).toBe('sin-fecha');
  });

  it('muestra la duración en horas y minutos', () => {
    expect(formatDuration(45)).toBe('45 min');
    expect(formatDuration(180)).toBe('3 h');
    expect(formatDuration(290)).toBe('4 h 50 min');
  });

  it('muestra la distancia en metros o kilómetros', () => {
    expect(formatDistance(850)).toBe('850 m');
    expect(formatDistance(3200)).toBe('3,2 km');
  });

  it('pluraliza las paradas', () => {
    expect(formatStops(1)).toBe('1 parada');
    expect(formatStops(4)).toBe('4 paradas');
  });
});
