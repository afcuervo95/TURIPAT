import { Service, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import {
  Observable,
  catchError,
  finalize,
  map,
  of,
  shareReplay,
  switchMap,
  tap,
  throwError,
} from 'rxjs';
import {
  Account,
  LoginRequest,
  LoginResult,
  RegisterMerchantRequest,
  RegisterTouristRequest,
  TokenPair,
} from '../models/auth.model';
import { AuthApi } from './auth.api';
import { StorageService } from './storage';

const REFRESH_KEY = 'turipat.refreshToken';
const ACCOUNT_KEY = 'turipat.account';
export const LOGIN_URL = '/merchant/login';

/**
 * Sesión del usuario con cuenta. El token de acceso vive solo en memoria (1 h); el
 * refresh token y la cuenta se guardan para sobrevivir a una recarga (24 h de
 * inactividad en el back, RNF-07).
 */
@Service()
export class AuthStore {
  private readonly api = inject(AuthApi);
  private readonly storage = inject(StorageService);
  private readonly router = inject(Router);

  private readonly _account = signal<Account | null>(this.restoreAccount());
  private readonly _accessToken = signal<string | null>(null);
  private refreshing$: Observable<string> | null = null;

  readonly account = this._account.asReadonly();
  readonly accessToken = this._accessToken.asReadonly();
  readonly isAuthenticated = computed(() => this._account() !== null);
  readonly isMerchant = computed(() => this._account()?.role === 'merchant');
  readonly isAdmin = computed(() => this._account()?.role === 'admin');

  login(credentials: LoginRequest): Observable<Account> {
    return this.api.login(credentials).pipe(
      tap((result) => this.startSession(result)),
      map((result) => result.account),
    );
  }

  /** Registra el comercio y abre su sesión de una vez («tu cuenta se activa al instante»). */
  registerMerchant(request: RegisterMerchantRequest): Observable<Account> {
    return this.api
      .registerMerchant(request)
      .pipe(switchMap(() => this.login({ email: request.email, password: request.password })));
  }

  /** Registra al turista y abre su sesión de una vez (T11, RF-02). */
  registerTourist(request: RegisterTouristRequest): Observable<Account> {
    return this.api
      .registerTourist(request)
      .pipe(switchMap(() => this.login({ email: request.email, password: request.password })));
  }

  /**
   * Al abrir la app con una sesión guardada, trae el perfil del back (`GET /auth/me`) para refrescar el
   * rol y el estado de la cuenta. Si la cuenta quedó suspendida o la sesión ya no sirve, la cierra.
   * Sin conexión no hace nada: se sigue con lo guardado.
   */
  syncProfile(): void {
    if (!this.canRefresh()) return;
    this.api.me().subscribe({
      next: (account) => {
        this._account.set(account);
        this.storage.setJson(ACCOUNT_KEY, account);
      },
      error: (error: { status?: number }) => {
        if (error.status === 401 || error.status === 403 || error.status === 404) {
          this.expireSession();
        }
      },
    });
  }

  /** Renueva el par de tokens. Varias llamadas simultáneas comparten una sola petición. */
  refresh(): Observable<string> {
    const refreshToken = this.storage.get(REFRESH_KEY);
    if (!refreshToken) return throwError(() => new Error('NO_SESSION'));

    this.refreshing$ ??= this.api.refresh(refreshToken).pipe(
      tap((pair) => this.saveTokens(pair)),
      map((pair) => pair.accessToken),
      finalize(() => (this.refreshing$ = null)),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.refreshing$;
  }

  canRefresh(): boolean {
    return this.storage.get(REFRESH_KEY) !== null;
  }

  /**
   * Cierre voluntario: revoca la sesión en el servidor (si falla, igual se limpia aquí).
   * `redirectTo`: sin valor, según el rol (el turista se queda donde está y el resto va al ingreso del
   * comercio); `null`, sin navegar; con texto, a esa URL.
   */
  logout(redirectTo?: string | null): Observable<void> {
    const refreshToken = this.storage.get(REFRESH_KEY);
    const revoke$ = refreshToken ? this.api.logout(refreshToken) : of(undefined);
    return revoke$.pipe(
      catchError(() => of(undefined)),
      finalize(() => this.expireSession(redirectTo)),
    );
  }

  /** Sesión vencida o inválida: limpia todo y, salvo que sea de turista, lleva al ingreso del comercio. */
  expireSession(redirectTo?: string | null): void {
    const wasTourist = this._account()?.role === 'tourist';
    this._account.set(null);
    this._accessToken.set(null);
    this.storage.remove(REFRESH_KEY);
    this.storage.remove(ACCOUNT_KEY);
    const target = redirectTo === undefined ? (wasTourist ? null : LOGIN_URL) : redirectTo;
    if (target) void this.router.navigateByUrl(target);
  }

  private startSession(result: LoginResult): void {
    this.saveTokens(result);
    this._account.set(result.account);
    this.storage.setJson(ACCOUNT_KEY, result.account);
  }

  private saveTokens(pair: TokenPair): void {
    this._accessToken.set(pair.accessToken);
    this.storage.set(REFRESH_KEY, pair.refreshToken);
  }

  /** Solo hay sesión si quedó el refresh token; la cuenta sola no basta. */
  private restoreAccount(): Account | null {
    if (!this.storage.get(REFRESH_KEY)) return null;
    return this.storage.getJson<Account>(ACCOUNT_KEY);
  }
}
