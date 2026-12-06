import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../config/api.config';
import { Page } from '../models/api.model';
import { ItinerarySummary } from '../models/itinerary.model';
import { MOCK_ITINERARIES } from '../mocks/mock-itinerary.api';
import { ItineraryApi } from './itinerary.api';

const API = 'http://api.test/api/v1';

describe('ItineraryApi', () => {
  let api: ItineraryApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: API },
      ],
    });
    api = TestBed.inject(ItineraryApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista el historial paginado y desempaqueta { success, data }', () => {
    const page: Page<ItinerarySummary> = {
      items: [...MOCK_ITINERARIES],
      pagination: { page: 2, limit: 5, total: 7, totalPages: 2 },
    };
    let result: Page<ItinerarySummary> | undefined;

    api.list(2, 5).subscribe((value) => (result = value));

    const req = http.expectOne((r) => r.url === `${API}/itineraries`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('limit')).toBe('5');
    req.flush({ success: true, data: page });
    expect(result).toEqual(page);
  });

  it('elimina una ruta con DELETE /itineraries/:id (204 sin cuerpo)', () => {
    let done = false;

    api.remove('665f1c2b9a1e4b3d2c1a0f99').subscribe(() => (done = true));

    const req = http.expectOne(`${API}/itineraries/665f1c2b9a1e4b3d2c1a0f99`);
    expect(req.request.method).toBe('DELETE');
    req.flush(null, { status: 204, statusText: 'No Content' });
    expect(done).toBe(true);
  });

  it('usa las rutas del back para el mapa, editar, optimizar y «Cómo llegar»', () => {
    const id = 'r1';
    const stop = 'p1';
    api.detail(id).subscribe();
    api.reorder(id, ['p2', 'p1']).subscribe();
    api.optimize(id).subscribe();
    api.removeStop(id, stop).subscribe();
    api.replacements(id, stop).subscribe();
    api.replace(id, stop, 'p9').subscribe();
    api.directions(id, stop).subscribe();

    const calls = [
      ['GET', `${API}/itineraries/r1`, null],
      ['PUT', `${API}/itineraries/r1/stops/order`, { placeIds: ['p2', 'p1'] }],
      ['POST', `${API}/itineraries/r1/optimize`, {}],
      ['DELETE', `${API}/itineraries/r1/stops/p1`, null],
      ['GET', `${API}/itineraries/r1/stops/p1/replacements`, null],
      ['POST', `${API}/itineraries/r1/stops/p1/replace`, { newPlaceId: 'p9' }],
      ['GET', `${API}/itineraries/r1/stops/p1/directions`, null],
    ] as const;
    for (const [method, url, body] of calls) {
      const req = http.expectOne((r) => r.method === method && r.url === url);
      expect(req.request.body).toEqual(body);
      req.flush({ success: true, data: {} });
    }
  });

  it('desempaqueta la ruta completa de { success, data }', () => {
    let result: unknown;
    api.optimize('r1').subscribe((value) => (result = value));

    http
      .expectOne(`${API}/itineraries/r1/optimize`)
      .flush({ success: true, data: { id: 'r1', optimizedByTsp: true } });

    expect(result).toEqual({ id: 'r1', optimizedByTsp: true });
  });
});
