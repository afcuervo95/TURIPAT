import { HttpClient } from '@angular/common/http';
import { Service, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_URL } from '../config/api.config';
import { ApiResponse } from '../models/api.model';
import {
  Account,
  LoginRequest,
  LoginResult,
  RegisterMerchantRequest,
  RegisterTouristRequest,
  TokenPair,
} from '../models/auth.model';

const unwrap = <T>(response: ApiResponse<T>): T => response.data;

/** HTTP puro del módulo auth del back (`/api/v1/auth`). Sin estado. */
@Service()
export class AuthApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${inject(API_URL)}/auth`;

  registerMerchant(body: RegisterMerchantRequest): Observable<Account> {
    return this.http.post<ApiResponse<Account>>(`${this.base}/merchants`, body).pipe(map(unwrap));
  }

  registerTourist(body: RegisterTouristRequest): Observable<Account> {
    return this.http.post<ApiResponse<Account>>(`${this.base}/tourists`, body).pipe(map(unwrap));
  }

  /** Perfil de la cuenta del token: el rol y el estado salen de la base en cada petición. */
  me(): Observable<Account> {
    return this.http.get<ApiResponse<Account>>(`${this.base}/me`).pipe(map(unwrap));
  }

  login(body: LoginRequest): Observable<LoginResult> {
    return this.http.post<ApiResponse<LoginResult>>(`${this.base}/login`, body).pipe(map(unwrap));
  }

  refresh(refreshToken: string): Observable<TokenPair> {
    return this.http
      .post<ApiResponse<TokenPair>>(`${this.base}/refresh`, { refreshToken })
      .pipe(map(unwrap));
  }

  logout(refreshToken: string): Observable<void> {
    return this.http.post<void>(`${this.base}/logout`, { refreshToken });
  }
}
