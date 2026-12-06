import { Service, inject, signal } from '@angular/core';
import { ApiError } from '@core/models/api.model';
import { AuthStore } from '@core/services/auth.store';
import { Observable, finalize, map, of, switchMap } from 'rxjs';
import { MerchantQrPlace } from '../models/qr.model';
import { saveBlob } from '../utils/save-blob';
import { QrApi } from './qr.api';

/**
 * Estado de la pantalla del código QR (M05). `load()` trae el local y el PNG del QR; ese mismo PNG
 * sirve de vista previa y de descarga, así lo que ve el comercio es exactamente lo que baja. El
 * cartel PDF se pide al back solo al pulsar el botón, porque al descargarlo el back marca el QR
 * como impreso (paso «Imprimir tu código QR» del Resumen).
 *
 * Mientras recarga conserva lo último que mostró, salvo que haya cambiado la cuenta.
 */
@Service()
export class QrStore {
  private readonly api = inject(QrApi);
  private readonly auth = inject(AuthStore);

  private readonly _place = signal<MerchantQrPlace | null>(null);
  private readonly _previewUrl = signal<string | null>(null);
  private readonly _loading = signal(false);
  private readonly _error = signal<ApiError | null>(null);
  private readonly _downloadingPoster = signal(false);
  private readonly _downloadError = signal<ApiError | null>(null);
  private pngBlob: Blob | null = null;
  private loadedFor: string | null = null;

  readonly place = this._place.asReadonly();
  /** URL temporal (`blob:`) de la imagen del QR para mostrarla; `null` mientras no llega. */
  readonly previewUrl = this._previewUrl.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  /** `true` mientras se baja el cartel PDF. */
  readonly downloadingPoster = this._downloadingPoster.asReadonly();
  readonly downloadError = this._downloadError.asReadonly();

  /** Pide el local y el PNG del QR; también sirve para «Reintentar». */
  load(): void {
    const accountId = this.auth.account()?.id ?? null;
    if (accountId !== this.loadedFor) {
      this._place.set(null);
      this.setPng(null);
      this.loadedFor = accountId;
    }
    this._loading.set(true);
    this._error.set(null);
    this._downloadError.set(null);
    this.api
      .getPlace()
      .pipe(
        switchMap((place) => {
          const png$: Observable<Blob | null> = place.qr ? this.api.getPng() : of(null);
          return png$.pipe(map((png) => ({ place, png })));
        }),
        finalize(() => this._loading.set(false)),
      )
      .subscribe({
        next: ({ place, png }) => {
          this._place.set(place);
          this.setPng(png);
        },
        error: (error: ApiError) => this._error.set(error),
      });
  }

  /** Guarda el PNG que ya está en pantalla (no vuelve a pedirlo al back). */
  downloadPng(): void {
    const place = this._place();
    if (place && this.pngBlob) {
      saveBlob(this.pngBlob, `qr-${place.shortCode}.png`);
    }
  }

  /** Pide el cartel al back y lo guarda; ignora un segundo toque mientras baja. */
  downloadPoster(): void {
    const place = this._place();
    if (!place || this._downloadingPoster()) {
      return;
    }
    this._downloadingPoster.set(true);
    this._downloadError.set(null);
    this.api
      .getPoster()
      .pipe(finalize(() => this._downloadingPoster.set(false)))
      .subscribe({
        next: (pdf) => saveBlob(pdf, `cartel-${place.shortCode}.pdf`),
        error: (error: ApiError) => this._downloadError.set(error),
      });
  }

  /** Cambia el PNG guardado y libera la URL temporal del anterior. */
  private setPng(blob: Blob | null): void {
    const previous = this._previewUrl();
    if (previous) {
      URL.revokeObjectURL(previous);
    }
    this.pngBlob = blob;
    this._previewUrl.set(blob ? URL.createObjectURL(blob) : null);
  }
}
