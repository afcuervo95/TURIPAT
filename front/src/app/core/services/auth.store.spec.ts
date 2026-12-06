import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { API_URL } from '../config/api.config';
import { Account } from '../models/auth.model';
import { AuthStore } from './auth.store';

const API = 'http://api.test/api/v1';
const merchant: Account = {
  id: '1',
  email: 'ceiba@correo.co',
  name: 'La Ceiba',
  role: 'merchant',
  status: 'active',
  emailVerified: false,
};

describe('AuthStore', () => {
  let store: AuthStore;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.fn>;

  const setup = () => {
    navigate = vi.fn().mockResolvedValue(true);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: API },
        { provide: Router, useValue: { navigateByUrl: navigate } },
      ],
    });
    store = TestBed.inject(AuthStore);
    http = TestBed.inject(HttpTestingController);
  };

  beforeEach(() => localStorage.clear());

  it('inicia sesión: guarda cuenta, token en memoria y refresh persistido', () => {
    setup();
    let result: Account | undefined;
    store.login({ email: merchant.email, password: 'clave1234' }).subscribe((a) => (result = a));

    http
      .expectOne(`${API}/auth/login`)
      .flush({ success: true, data: { account: merchant, accessToken: 'A1', refreshToken: 'R1' } });

    expect(result).toEqual(merchant);
    expect(store.isMerchant()).toBe(true);
    expect(store.accessToken()).toBe('A1');
    expect(localStorage.getItem('turipat.refreshToken')).toBe('R1');
  });

  it('registra el comercio y abre su sesión de una vez', () => {
    setup();
    let result: Account | undefined;
    store
      .registerMerchant({
        legalName: 'La Ceiba',
        nit: { number: '900123456', checkDigit: 8 },
        contactEmail: merchant.email,
        email: merchant.email,
        password: 'clave1234',
      })
      .subscribe((a) => (result = a));

    http.expectOne(`${API}/auth/merchants`).flush({ success: true, data: merchant });
    http
      .expectOne(`${API}/auth/login`)
      .flush({ success: true, data: { account: merchant, accessToken: 'A1', refreshToken: 'R1' } });

    expect(result).toEqual(merchant);
    expect(store.isMerchant()).toBe(true);
  });

  it('registra al turista y abre su sesión de una vez', () => {
    setup();
    const tourist: Account = { ...merchant, id: '2', name: 'Camila', role: 'tourist' };
    let result: Account | undefined;
    store
      .registerTourist({ name: 'Camila', email: 'camila@correo.co', password: 'clave1234' })
      .subscribe((a) => (result = a));

    http.expectOne(`${API}/auth/tourists`).flush({ success: true, data: tourist });
    http
      .expectOne(`${API}/auth/login`)
      .flush({ success: true, data: { account: tourist, accessToken: 'A1', refreshToken: 'R1' } });

    expect(result).toEqual(tourist);
    expect(store.isAuthenticated()).toBe(true);
    expect(store.isMerchant()).toBe(false);
  });

  it('al abrir con sesión guardada refresca el perfil desde /auth/me', () => {
    localStorage.setItem('turipat.refreshToken', 'R1');
    localStorage.setItem('turipat.account', JSON.stringify(merchant));
    setup();

    store.syncProfile();
    http.expectOne(`${API}/auth/me`).flush({ success: true, data: { ...merchant, name: 'Nuevo' } });

    expect(store.account()?.name).toBe('Nuevo');
  });

  it('cierra la sesión si /auth/me dice que la cuenta quedó suspendida', () => {
    localStorage.setItem('turipat.refreshToken', 'R1');
    localStorage.setItem('turipat.account', JSON.stringify(merchant));
    setup();

    store.syncProfile();
    http.expectOne(`${API}/auth/me`).flush(null, { status: 403, statusText: 'Forbidden' });

    expect(store.isAuthenticated()).toBe(false);
    expect(navigate).toHaveBeenCalledWith('/merchant/login');
  });

  it('no consulta el perfil si no hay sesión guardada', () => {
    setup();

    store.syncProfile();

    http.expectNone(`${API}/auth/me`);
  });

  it('el turista que cierra sesión se queda donde está (sin ir al ingreso del comercio)', () => {
    localStorage.setItem('turipat.refreshToken', 'R1');
    localStorage.setItem('turipat.account', JSON.stringify({ ...merchant, role: 'tourist' }));
    setup();

    store.logout().subscribe();
    http.expectOne(`${API}/auth/logout`).flush(null, { status: 204, statusText: 'No Content' });

    expect(store.isAuthenticated()).toBe(false);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('logout(null) cierra la sesión sin navegar y logout(url) va a esa URL', () => {
    localStorage.setItem('turipat.refreshToken', 'R1');
    localStorage.setItem('turipat.account', JSON.stringify(merchant));
    setup();

    store.logout(null).subscribe();
    http.expectOne(`${API}/auth/logout`).flush(null, { status: 204, statusText: 'No Content' });
    expect(navigate).not.toHaveBeenCalled();

    store.expireSession('/explore');
    expect(navigate).toHaveBeenCalledWith('/explore');
  });

  it('restaura la sesión tras recargar solo si hay refresh token', () => {
    localStorage.setItem('turipat.account', JSON.stringify(merchant));
    setup();
    expect(store.isAuthenticated()).toBe(false);

    TestBed.resetTestingModule();
    localStorage.setItem('turipat.refreshToken', 'R1');
    setup();
    expect(store.isMerchant()).toBe(true);
  });

  it('comparte una sola petición de refresh entre llamadas simultáneas', () => {
    localStorage.setItem('turipat.refreshToken', 'R1');
    setup();
    const tokens: string[] = [];
    store.refresh().subscribe((t) => tokens.push(t));
    store.refresh().subscribe((t) => tokens.push(t));

    http
      .expectOne(`${API}/auth/refresh`)
      .flush({ success: true, data: { accessToken: 'A2', refreshToken: 'R2' } });

    expect(tokens).toEqual(['A2', 'A2']);
    expect(localStorage.getItem('turipat.refreshToken')).toBe('R2');
  });

  it('cierra sesión aunque el back falle y lleva al ingreso', () => {
    localStorage.setItem('turipat.refreshToken', 'R1');
    localStorage.setItem('turipat.account', JSON.stringify(merchant));
    setup();

    store.logout().subscribe();
    http.expectOne(`${API}/auth/logout`).flush(null, { status: 500, statusText: 'Error' });

    expect(store.isAuthenticated()).toBe(false);
    expect(localStorage.getItem('turipat.refreshToken')).toBeNull();
    expect(navigate).toHaveBeenCalledWith('/merchant/login');
  });
});
