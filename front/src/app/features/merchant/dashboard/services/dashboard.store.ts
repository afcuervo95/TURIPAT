import { Service, inject, signal } from '@angular/core';
import { ApiError } from '@core/models/api.model';
import { AuthStore } from '@core/services/auth.store';
import { finalize } from 'rxjs';
import { MerchantDashboard } from '../models/dashboard.model';
import { DashboardApi } from './dashboard.api';

/**
 * Estado del Resumen del comercio. Mientras recarga conserva lo último que mostró, salvo que haya
 * cambiado la cuenta (otra sesión no debe ver las cifras de la anterior).
 */
@Service()
export class DashboardStore {
  private readonly api = inject(DashboardApi);
  private readonly auth = inject(AuthStore);

  private readonly _data = signal<MerchantDashboard | null>(null);
  private readonly _loading = signal(false);
  private readonly _error = signal<ApiError | null>(null);
  private loadedFor: string | null = null;

  readonly data = this._data.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  /** Pide el resumen al back; también sirve para «Reintentar». */
  load(): void {
    const accountId = this.auth.account()?.id ?? null;
    if (accountId !== this.loadedFor) {
      this._data.set(null);
      this.loadedFor = accountId;
    }
    this._loading.set(true);
    this._error.set(null);
    this.api
      .get()
      .pipe(finalize(() => this._loading.set(false)))
      .subscribe({
        next: (dashboard) => this._data.set(dashboard),
        error: (error: ApiError) => this._error.set(error),
      });
  }
}
