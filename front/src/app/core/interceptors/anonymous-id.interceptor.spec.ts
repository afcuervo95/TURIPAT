import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../config/api.config';
import { AnonymousIdService } from '../services/anonymous-id';
import { AuthStore } from '../services/auth.store';
import { anonymousIdInterceptor } from './anonymous-id.interceptor';

const API = 'http://api.test/api/v1';
const DEVICE = '3f1a7c9e-5b2d-4e8a-9c41-0d6f2a7b8e15';

describe('anonymousIdInterceptor', () => {
  let client: HttpClient;
  let http: HttpTestingController;
  const accessToken = signal<string | null>(null);

  beforeEach(() => {
    accessToken.set(null);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([anonymousIdInterceptor])),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: API },
        { provide: AuthStore, useValue: { accessToken } },
        { provide: AnonymousIdService, useValue: { get: () => DEVICE } },
      ],
    });
    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sin sesión agrega X-Anonymous-Id a las peticiones de /itineraries', () => {
    client.get(`${API}/itineraries`).subscribe();
    client.delete(`${API}/itineraries/abc`).subscribe();

    for (const req of http.match((r) => r.url.startsWith(`${API}/itineraries`))) {
      expect(req.request.headers.get('X-Anonymous-Id')).toBe(DEVICE);
      req.flush(null);
    }
  });

  it('con sesión no lo envía: el back identifica por el token', () => {
    accessToken.set('A1');

    client.get(`${API}/itineraries`).subscribe();

    const req = http.expectOne(`${API}/itineraries`);
    expect(req.request.headers.has('X-Anonymous-Id')).toBe(false);
    req.flush(null);
  });

  it('no lo envía a otros recursos ni a otros dominios', () => {
    client.get(`${API}/auth/me`).subscribe();
    client.get('https://otro.example/itineraries').subscribe();

    const own = http.expectOne(`${API}/auth/me`);
    const external = http.expectOne('https://otro.example/itineraries');
    expect(own.request.headers.has('X-Anonymous-Id')).toBe(false);
    expect(external.request.headers.has('X-Anonymous-Id')).toBe(false);
    own.flush(null);
    external.flush(null);
  });
});
