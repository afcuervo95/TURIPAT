import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { MOCK_DELAY_MS } from './mock-auth.api';
import { MockPlacesApi } from './mock-places.api';

describe('MockPlacesApi', () => {
  let api: MockPlacesApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [MockPlacesApi, { provide: MOCK_DELAY_MS, useValue: 0 }],
    });
    api = TestBed.inject(MockPlacesApi);
  });

  it('sin ubicación no devuelve distancias y respeta el límite', async () => {
    const page = await firstValueFrom(api.list({ limit: 3 }));

    expect(page.items).toHaveLength(3);
    expect(page.items.every((place) => place.distanceM === undefined)).toBe(true);
    expect(page.pagination).toMatchObject({ page: 1, limit: 3, total: 11, totalPages: 4 });
  });

  it('con ubicación ordena por cercanía y trae `distanceM`', async () => {
    // Junto al Museo Lucy Tejada.
    const page = await firstValueFrom(
      api.list({ near: { latitude: 4.8155, longitude: -75.694 }, limit: 5 }),
    );

    expect(page.items[0].name).toBe('Museo Lucy Tejada');
    const distances = page.items.map((place) => place.distanceM!);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
  });

  it('con `radiusM` deja fuera los lugares lejanos', async () => {
    const page = await firstValueFrom(
      api.list({ near: { latitude: 4.8155, longitude: -75.694 }, radiusM: 300 }),
    );

    expect(page.items.length).toBeGreaterThan(0);
    expect(page.items.every((place) => place.distanceM! <= 300)).toBe(true);
    expect(page.items.map((place) => place.name)).not.toContain('Jardín Botánico UTP');
  });

  it('la ficha del lugar trae los datos que la lista no devuelve', async () => {
    const detail = await firstValueFrom(api.detail('taller-ceramica-la-ceiba'));

    expect(detail).toMatchObject({
      id: 'taller-ceramica-la-ceiba',
      name: 'Taller de cerámica La Ceiba',
      address: { line: 'Calle 20 #7-45', city: 'Pereira' },
      rating: { average: 4.7, total: 38 },
    });
    expect(detail.categories.map((category) => category.name)).toEqual(['Artesanía']);
    expect(detail.openingHours).toHaveLength(7);
  });

  it('la ficha de un lugar inexistente responde error, como el 404 del back', async () => {
    await expect(firstValueFrom(api.detail('no-existe'))).rejects.toThrow('Lugar no encontrado');
  });
});
