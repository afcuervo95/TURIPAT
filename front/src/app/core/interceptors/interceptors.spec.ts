import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { API_URL } from '../config/api.config';
import { ApiError } from '../models/api.model';
import { authInterceptor } from './auth.interceptor';
import { errorInterceptor } from './error.interceptor';

const API = 'http://api.test/api/v1';

describe('interceptores HTTP', () => {
  let client: HttpClient;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('turipat.refreshToken', 'R1');
    navigate = vi.fn().mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor, authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: API },
        { provide: Router, useValue: { navigateByUrl: navigate } },
      ],
    });
    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
  });

  it('ante un 401 renueva la sesión y reintenta con el token nuevo', () => {
    let body: unknown;
    client.get(`${API}/stores/mine`).subscribe((b) => (body = b));

    http.expectOne(`${API}/stores/mine`).flush(null, { status: 401, statusText: 'No' });
    http
      .expectOne(`${API}/auth/refresh`)
      .flush({ success: true, data: { accessToken: 'A2', refreshToken: 'R2' } });
    const retry = http.expectOne(`${API}/stores/mine`);
    expect(retry.request.headers.get('Authorization')).toBe('Bearer A2');
    retry.flush({ ok: true });

    expect(body).toEqual({ ok: true });
  });

  it('si el refresh falla, cierra la sesión y propaga un ApiError', () => {
    let error: ApiError | undefined;
    client.get(`${API}/stores/mine`).subscribe({ error: (e: ApiError) => (error = e) });

    http.expectOne(`${API}/stores/mine`).flush(null, { status: 401, statusText: 'No' });
    http
      .expectOne(`${API}/auth/refresh`)
      .flush(
        { success: false, error: { code: 'UNAUTHORIZED', message: 'Sesión no válida' } },
        { status: 401, statusText: 'No' },
      );

    expect(navigate).toHaveBeenCalledWith('/merchant/login');
    expect(localStorage.getItem('turipat.refreshToken')).toBeNull();
    expect(error?.status).toBe(401);
  });

  it('no agrega token ni renueva en las rutas públicas de auth', () => {
    let error: ApiError | undefined;
    client.post(`${API}/auth/login`, {}).subscribe({ error: (e: ApiError) => (error = e) });

    const req = http.expectOne(`${API}/auth/login`);
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush(
      { success: false, error: { code: 'UNAUTHORIZED', message: 'Credenciales inválidas' } },
      { status: 401, statusText: 'No' },
    );

    expect(error?.message).toBe('Credenciales inválidas');
    http.expectNone(`${API}/auth/refresh`);
  });

  it('traduce errores de validación, red y servidor', () => {
    const errors: ApiError[] = [];
    client.post(`${API}/auth/merchants`, {}).subscribe({ error: (e: ApiError) => errors.push(e) });
    client.get(`${API}/a`).subscribe({ error: (e: ApiError) => errors.push(e) });
    client.get(`${API}/b`).subscribe({ error: (e: ApiError) => errors.push(e) });

    http.expectOne(`${API}/auth/merchants`).flush(
      {
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Datos de entrada inválidos',
          details: { email: ['Escribe un correo válido'] },
        },
      },
      { status: 400, statusText: 'Bad' },
    );
    http.expectOne(`${API}/a`).error(new ProgressEvent('error'));
    http.expectOne(`${API}/b`).flush(null, { status: 503, statusText: 'Down' });

    expect(errors[0]?.fieldErrors['email']).toEqual(['Escribe un correo válido']);
    expect(errors[1]?.code).toBe('OFFLINE');
    expect(errors[2]?.message).toContain('Tuvimos un problema');
  });
});
