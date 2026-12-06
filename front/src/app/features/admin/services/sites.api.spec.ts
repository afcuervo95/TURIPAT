import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '@core/config/api.config';
import { SitesApi, parseCoordinate, toSite, toSiteBody } from './sites.api';

const API = 'http://api.test';

/** Sitio como lo devuelve el back (`HeritageSiteDto`). */
const dto = {
  id: 's1',
  name: 'Plaza de Bolívar',
  shortDescription: 'Plaza fundacional',
  culturalDescription: 'Corazón histórico',
  address: { line: 'Carrera 7', city: 'Pereira' },
  location: { latitude: 4.81375, longitude: -75.69545 },
  categoryIds: ['c1'],
  photos: [
    { url: 'http://media/b.jpg', sortOrder: 1 },
    { url: 'http://media/a.jpg', sortOrder: 0 },
  ],
  openingHours: [
    { weekday: 1, slots: [{ opensAt: '08:00', closesAt: '18:00' }] },
    { weekday: 2, slots: [{ opensAt: '08:00', closesAt: '18:00' }] },
    { weekday: 7, slots: [] },
  ],
  averageVisitMinutes: 20,
  status: 'published',
} as const;

describe('SitesApi', () => {
  let api: SitesApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: API },
      ],
    });
    api = TestBed.inject(SitesApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('la lista del back es paginada ({ items }) y se adapta al formulario', () => {
    let result: unknown;
    api.list().subscribe((value) => (result = value));
    const req = http.expectOne((r) => r.url === `${API}/admin/heritage-sites`);
    expect(req.request.params.get('limit')).toBe('50');
    req.flush({
      success: true,
      data: { items: [dto], pagination: { page: 1, limit: 50, total: 1, totalPages: 1 } },
    });

    expect(result).toEqual([toSite(dto as never)]);
  });

  it('toSite lee ubicación, días abiertos, tramo y fotos en orden', () => {
    const site = toSite(dto as never);

    expect(site).toMatchObject({
      lat: '4,81375',
      lng: '-75,69545',
      openDays: [1, 2],
      opensAt: '08:00',
      closesAt: '18:00',
      description: 'Corazón histórico',
      addressLine: 'Carrera 7',
      published: true,
    });
    expect(site.photos.map((photo) => photo.url)).toEqual([
      'http://media/a.jpg',
      'http://media/b.jpg',
    ]);
  });

  it('toSiteBody arma el cuerpo que valida el back (coma decimal, horario por día)', () => {
    const body = toSiteBody({
      ...toSite(dto as never),
      lat: '4,8',
      lng: '-75.69',
      openDays: [3, 1],
    });

    expect(body).toEqual({
      name: 'Plaza de Bolívar',
      shortDescription: 'Plaza fundacional',
      culturalDescription: 'Corazón histórico',
      address: { line: 'Carrera 7', city: 'Pereira' },
      location: { latitude: 4.8, longitude: -75.69 },
      categoryIds: ['c1'],
      openingHours: [
        { weekday: 1, slots: [{ opensAt: '08:00', closesAt: '18:00' }] },
        { weekday: 3, slots: [{ opensAt: '08:00', closesAt: '18:00' }] },
      ],
      averageVisitMinutes: 20,
    });
  });

  it('usa las rutas del back para crear, editar, publicar, eliminar y las fotos', () => {
    const site = toSite(dto as never);
    const file = new File(['x'], 'foto.jpg', { type: 'image/jpeg' });
    api.create(site).subscribe();
    api.update('s1', site).subscribe();
    api.publish('s1').subscribe();
    api.unpublish('s1').subscribe();
    api.remove('s1').subscribe();
    api.uploadPhoto('s1', file).subscribe();
    api.removePhoto('s1', 'http://media/a.jpg').subscribe();

    const base = `${API}/admin/heritage-sites`;
    const expected = [
      ['POST', base],
      ['PATCH', `${base}/s1`],
      ['POST', `${base}/s1/publish`],
      ['POST', `${base}/s1/unpublish`],
      ['DELETE', `${base}/s1`],
      ['POST', `${base}/s1/photos`],
      ['DELETE', `${base}/s1/photos`],
    ] as const;
    for (const [method, url] of expected) {
      const req = http.expectOne((r) => r.method === method && r.url === url);
      if (url.endsWith('/photos') && method === 'POST') {
        expect((req.request.body as FormData).get('photo')).toBe(file);
      }
      if (url.endsWith('/photos') && method === 'DELETE') {
        expect(req.request.body).toEqual({ url: 'http://media/a.jpg' });
      }
      req.flush(
        method === 'DELETE' && !url.endsWith('/photos') ? null : { success: true, data: dto },
      );
    }
  });

  it('parseCoordinate acepta coma o punto y rechaza texto', () => {
    expect(parseCoordinate('4,8137')).toBe(4.8137);
    expect(parseCoordinate('-75.69')).toBe(-75.69);
    expect(Number.isNaN(parseCoordinate('norte'))).toBe(true);
  });
});
