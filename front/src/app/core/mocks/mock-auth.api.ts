import { InjectionToken, Service, inject } from '@angular/core';
import { Observable, map, switchMap, throwError, timer } from 'rxjs';
import { ApiError } from '../models/api.model';
import {
  Account,
  LoginRequest,
  LoginResult,
  RegisterMerchantRequest,
  RegisterTouristRequest,
  TokenPair,
} from '../models/auth.model';
import { AuthApi } from '../services/auth.api';
import { StorageService } from '../services/storage';

/** Latencia simulada de cada llamada; en los tests se pone en 0. */
export const MOCK_DELAY_MS = new InjectionToken<number>('MOCK_DELAY_MS', {
  providedIn: 'root',
  factory: () => 500,
});

/** Datos de prueba: solo existen con `environment.useMocks`. Correo y clave del mockup M02. */
export const MOCK_MERCHANT = { email: 'laceiba@correo.com', password: 'clave1234' } as const;

interface MockAccount extends Account {
  password: string;
  nit: string | null;
}

const SEED: MockAccount = {
  id: 'mock-1',
  email: MOCK_MERCHANT.email,
  password: MOCK_MERCHANT.password,
  name: 'La Ceiba',
  role: 'merchant',
  status: 'active',
  emailVerified: true,
  nit: '890903938',
};

/** Administrador de prueba para entrar a `/admin` con mocks. */
export const MOCK_ADMIN = { email: 'admin@turipat.co', password: 'clave1234' } as const;

const ADMIN_SEED: MockAccount = {
  id: 'mock-admin',
  email: MOCK_ADMIN.email,
  password: MOCK_ADMIN.password,
  name: 'Administración',
  role: 'admin',
  status: 'active',
  emailVerified: true,
  nit: null,
};

const REGISTERED_KEY = 'turipat.mock.accounts';
const REFRESH_PREFIX = 'mock-refresh-';

/**
 * Sustituto de `AuthApi` para trabajar el front sin back. Responde con la misma forma que
 * `/api/v1/auth` y los mismos errores (`ApiError`, ya traducidos). Los comercios que se registran
 * quedan en `localStorage` para poder ingresar con ellos después. Solo para desarrollo.
 */
@Service({ autoProvided: false })
export class MockAuthApi implements Pick<
  AuthApi,
  'registerMerchant' | 'registerTourist' | 'me' | 'login' | 'refresh' | 'logout'
> {
  private readonly storage = inject(StorageService);
  private readonly delay = inject(MOCK_DELAY_MS);

  registerMerchant(body: RegisterMerchantRequest): Observable<Account> {
    const email = body.email.toLowerCase();
    const accounts = this.accounts();
    if (accounts.some((a) => a.email === email)) {
      return this.fail(409, 'CONFLICT', 'Ya existe una cuenta con ese correo');
    }
    if (accounts.some((a) => a.nit === body.nit.number)) {
      return this.fail(409, 'CONFLICT', 'Ya existe un comercio registrado con ese NIT');
    }
    const created: MockAccount = {
      id: `mock-${Date.now()}`,
      email,
      password: body.password,
      name: body.legalName,
      role: 'merchant',
      status: 'pendingVerification',
      emailVerified: false,
      nit: body.nit.number,
    };
    this.storage.setJson(REGISTERED_KEY, [...this.registered(), created]);
    return this.respond(() => toAccount(created));
  }

  registerTourist(body: RegisterTouristRequest): Observable<Account> {
    const email = body.email.toLowerCase();
    if (this.accounts().some((a) => a.email === email)) {
      return this.fail(409, 'CONFLICT', 'Ya existe una cuenta con ese correo');
    }
    const created: MockAccount = {
      id: `mock-${Date.now()}`,
      email,
      password: body.password,
      name: body.name,
      role: 'tourist',
      status: 'active',
      emailVerified: false,
      nit: null,
    };
    this.storage.setJson(REGISTERED_KEY, [...this.registered(), created]);
    return this.respond(() => toAccount(created));
  }

  /** La cuenta sale del refresh token guardado (el mock no ve el encabezado Authorization). */
  me(): Observable<Account> {
    const token = this.storage.get('turipat.refreshToken') ?? '';
    const id = token.startsWith(REFRESH_PREFIX) ? token.slice(REFRESH_PREFIX.length) : null;
    const found = this.accounts().find((a) => a.id === id);
    return found
      ? this.respond(() => toAccount(found))
      : this.fail(401, 'UNAUTHORIZED', 'No autenticado');
  }

  login(body: LoginRequest): Observable<LoginResult> {
    const found = this.accounts().find((a) => a.email === body.email.toLowerCase());
    if (!found || found.password !== body.password) {
      return this.fail(401, 'UNAUTHORIZED', 'Credenciales inválidas');
    }
    return this.respond(() => ({ account: toAccount(found), ...tokensFor(found.id) }));
  }

  refresh(refreshToken: string): Observable<TokenPair> {
    const id = refreshToken.startsWith(REFRESH_PREFIX)
      ? refreshToken.slice(REFRESH_PREFIX.length)
      : null;
    if (!id || !this.accounts().some((a) => a.id === id)) {
      return this.fail(401, 'UNAUTHORIZED', 'Sesión no válida');
    }
    return this.respond(() => tokensFor(id));
  }

  logout(): Observable<void> {
    return this.respond(() => undefined);
  }

  private registered(): MockAccount[] {
    return this.storage.getJson<MockAccount[]>(REGISTERED_KEY) ?? [];
  }

  private accounts(): MockAccount[] {
    return [SEED, ADMIN_SEED, ...this.registered()];
  }

  private respond<T>(value: () => T): Observable<T> {
    return timer(this.delay).pipe(map(value));
  }

  private fail(status: number, code: string, message: string): Observable<never> {
    const error: ApiError = { status, code, message, fieldErrors: {} };
    return timer(this.delay).pipe(switchMap(() => throwError(() => error)));
  }
}

const tokensFor = (id: string): TokenPair => ({
  accessToken: `mock-access-${id}`,
  refreshToken: `${REFRESH_PREFIX}${id}`,
});

const toAccount = ({ password: _password, nit: _nit, ...account }: MockAccount): Account => account;
