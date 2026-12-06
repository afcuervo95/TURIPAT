import { walkingDirectionsUrl } from './walking-directions';

describe('walkingDirectionsUrl', () => {
  it('arma el enlace de Google Maps a pie con el destino codificado', () => {
    expect(walkingDirectionsUrl('Calle 20 #7-45, Pereira')).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=Calle%2020%20%237-45%2C%20Pereira&travelmode=walking',
    );
  });
});
