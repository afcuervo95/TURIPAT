import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../config/api.config';
import { PlaceDetail } from '../models/place.model';
import { PlacesApi } from './places.api';

const API = 'http://api.test/api/v1';
const PAGINATION = { page: 1, limit: 5, total: 1, totalPages: 1 };

describe('PlacesApi', () => {
  let api: PlacesApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: API },
      ],
    });
    api = TestBed.inject(PlacesApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sin ubicación no envía `near` ni `radiusM` y convierte `_id` en `id`', () => {
    let result: unknown;

    api.list({ limit: 5 }).subscribe((value) => (result = value));

    const req = http.expectOne((r) => r.url === `${API}/places`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.has('near')).toBe(false);
    expect(req.request.params.has('radiusM')).toBe(false);
    expect(req.request.params.get('limit')).toBe('5');
    req.flush({
      success: true,
      data: {
        items: [{ _id: '656000000000000000000001', type: 'heritage', name: 'Plaza de Bolívar' }],
        pagination: PAGINATION,
      },
    });
    expect(result).toEqual({
      items: [{ id: '656000000000000000000001', type: 'heritage', name: 'Plaza de Bolívar' }],
      pagination: PAGINATION,
    });
  });

  it('con ubicación envía `near` como `lng,lat` y conserva `distanceM`', () => {
    let result: { items: { distanceM?: number }[] } | undefined;

    api
      .list({ near: { latitude: 4.8143, longitude: -75.6946 }, radiusM: 2000 })
      .subscribe((value) => (result = value));

    const req = http.expectOne((r) => r.url === `${API}/places`);
    expect(req.request.params.get('near')).toBe('-75.6946,4.8143');
    expect(req.request.params.get('radiusM')).toBe('2000');
    req.flush({
      success: true,
      data: {
        items: [{ _id: '1', type: 'business', name: 'Café', distanceM: 350 }],
        pagination: PAGINATION,
      },
    });
    expect(result?.items[0].distanceM).toBe(350);
  });

  it('no manda `radiusM` si no hay `near` (el back responde 400)', () => {
    api.list({ radiusM: 2000 }).subscribe();

    const req = http.expectOne((r) => r.url === `${API}/places`);
    expect(req.request.params.has('radiusM')).toBe(false);
    req.flush({ success: true, data: { items: [], pagination: PAGINATION } });
  });

  it('la ficha del lugar convierte `_id` en `id` y conserva horarios y rating', () => {
    let result: PlaceDetail | undefined;

    api.detail('656000000000000000000007').subscribe((value) => (result = value));

    const req = http.expectOne(`${API}/places/656000000000000000000007`);
    expect(req.request.method).toBe('GET');
    req.flush({
      success: true,
      data: {
        _id: '656000000000000000000007',
        type: 'business',
        name: 'Taller de cerámica La Ceiba',
        categories: [{ id: '655000000000000000000005', name: 'Artesanía' }],
        address: { line: 'Calle 20 #7-45', city: 'Pereira' },
        openingHours: [{ weekday: 1, slots: [{ opensAt: '09:00', closesAt: '18:00' }] }],
        exceptions: [],
        rating: { average: 4.7, total: 38 },
      },
    });
    expect(result).toEqual({
      id: '656000000000000000000007',
      type: 'business',
      name: 'Taller de cerámica La Ceiba',
      categories: [{ id: '655000000000000000000005', name: 'Artesanía' }],
      address: { line: 'Calle 20 #7-45', city: 'Pereira' },
      openingHours: [{ weekday: 1, slots: [{ opensAt: '09:00', closesAt: '18:00' }] }],
      exceptions: [],
      rating: { average: 4.7, total: 38 },
    });
  });
});
