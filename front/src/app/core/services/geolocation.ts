import { Service, computed, signal } from '@angular/core';
import { GeoPoint, LocationPermission, LocationStatus } from '../models/geo.model';

/** Edad máxima de una posición guardada por el navegador que aceptamos sin pedir otra. */
const CACHED_POSITION_MAX_AGE_MS = 10 * 60 * 1000;
/** Tiempo máximo para calcular una posición nueva (sin contar lo que el usuario tarda en el aviso del navegador). */
const FRESH_POSITION_TIMEOUT_MS = 8000;
/** Red de seguridad: algunos navegadores nunca responden si el aviso se cierra sin elegir. */
const SAFETY_TIMEOUT_MS = 30000;

/**
 * Ubicación del usuario como signals.
 *
 * Privacidad (Ley 1581): la posición solo vive en memoria durante la sesión;
 * no se guarda en almacenamiento ni se envía al backend desde aquí.
 */
@Service()
export class GeolocationService {
  private readonly _position = signal<GeoPoint | null>(null);
  private readonly _status = signal<LocationStatus>(this.isSupported() ? 'idle' : 'unsupported');
  private pending: Promise<GeoPoint | null> | null = null;

  readonly position = this._position.asReadonly();
  readonly status = this._status.asReadonly();
  readonly isLocating = computed(() => this._status() === 'locating');

  /** Consulta el permiso sin mostrar ningún aviso al usuario. */
  async permission(): Promise<LocationPermission> {
    if (!this.isSupported()) return 'denied';
    try {
      const result = await navigator.permissions.query({ name: 'geolocation' });
      return result.state;
    } catch {
      return 'unknown';
    }
  }

  /**
   * Obtiene la posición. Primero intenta una posición reciente que el navegador ya
   * tenga (respuesta inmediata) y, si no hay, calcula una nueva. Si ya hay una
   * búsqueda en curso, reutiliza la misma promesa.
   */
  locate(): Promise<GeoPoint | null> {
    if (!this.isSupported()) {
      this._status.set('unsupported');
      return Promise.resolve(null);
    }
    this.pending ??= this.resolvePosition().finally(() => (this.pending = null));
    return this.pending;
  }

  private async resolvePosition(): Promise<GeoPoint | null> {
    this._status.set('locating');
    try {
      const position =
        (await this.cachedPosition()) ??
        (await this.request({
          enableHighAccuracy: false,
          timeout: FRESH_POSITION_TIMEOUT_MS,
          maximumAge: CACHED_POSITION_MAX_AGE_MS,
        }));
      const point: GeoPoint = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      this._position.set(point);
      this._status.set('ready');
      return point;
    } catch (error: unknown) {
      this._status.set(this.statusFromError(error));
      return null;
    }
  }

  /** Devuelve la última posición conocida por el navegador, o `null` si no tiene una reciente. */
  private async cachedPosition(): Promise<GeolocationPosition | null> {
    try {
      return await this.request({ maximumAge: CACHED_POSITION_MAX_AGE_MS, timeout: 0 });
    } catch (error: unknown) {
      // Timeout inmediato = no hay posición guardada; cualquier otro error se propaga.
      if (this.errorCode(error) === GeolocationPositionError.TIMEOUT) return null;
      throw error;
    }
  }

  private request(options: PositionOptions): Promise<GeolocationPosition> {
    return new Promise((resolve, reject) => {
      const safety = setTimeout(
        () => reject({ code: GeolocationPositionError.TIMEOUT }),
        SAFETY_TIMEOUT_MS,
      );
      navigator.geolocation.getCurrentPosition(
        (position) => {
          clearTimeout(safety);
          resolve(position);
        },
        (error) => {
          clearTimeout(safety);
          reject(error);
        },
        options,
      );
    });
  }

  private statusFromError(error: unknown): LocationStatus {
    switch (this.errorCode(error)) {
      case GeolocationPositionError.PERMISSION_DENIED:
        return 'denied';
      case GeolocationPositionError.TIMEOUT:
        return 'timeout';
      default:
        return 'unavailable';
    }
  }

  private errorCode(error: unknown): number | undefined {
    return typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      typeof error.code === 'number'
      ? error.code
      : undefined;
  }

  /** La geolocalización solo funciona en contextos seguros (HTTPS o localhost). */
  private isSupported(): boolean {
    return typeof window !== 'undefined' && window.isSecureContext && 'geolocation' in navigator;
  }
}
