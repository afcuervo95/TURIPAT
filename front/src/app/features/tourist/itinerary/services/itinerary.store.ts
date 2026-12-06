import { Service, computed, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiError } from '@core/models/api.model';
import { ItineraryDetail, StopDirections } from '@core/models/itinerary.model';
import { ActiveItineraryService } from '@core/services/active-itinerary';
import { ItineraryApi } from '@core/services/itinerary.api';
import { formatDistance } from '@shared/utils/format-distance';
import { ItineraryStop, PlaceSuggestion, RemoveNotice } from '../models/itinerary.model';
import { toStops, toSuggestion, toSummary } from '../utils/itinerary-view';

export type ItineraryStatus = 'idle' | 'loading' | 'ready' | 'empty' | 'error';

/** Parada que el turista quitó y espera respuesta en la hoja T06 (todavía sigue en el back). */
export interface PendingRemoval {
  readonly stop: ItineraryStop;
  readonly index: number;
  /** Totales estimados sin la parada (los reales llegan del back al confirmar). */
  readonly notice: RemoveNotice;
  /** `undefined` mientras se buscan sugerencias; `null` si no hay ninguna. */
  readonly suggestion: PlaceSuggestion | null | undefined;
  readonly message: string | null;
}

const asApiError = (error: unknown): Partial<ApiError> => (error ?? {}) as Partial<ApiError>;

/** Mensaje del back cuando es una regla de negocio (4xx); genérico si es red o servidor. */
const messageOf = (error: unknown, fallback: string): string => {
  const { status, message } = asApiError(error);
  return status && status >= 400 && status < 500 && status !== 404 && message ? message : fallback;
};

/**
 * Estado de la ruta abierta en el mapa (T05/T06): la carga, el orden manual, «Optimizar ruta»,
 * quitar y reemplazar paradas. Cada cambio se guarda en el back y la vista usa siempre la ruta
 * que él devuelve (horarios, tramos y totales reales).
 *
 * Quitar respeta el contrato del back: las sugerencias y el reemplazo se piden con la parada
 * **todavía** en la ruta; solo si el turista rechaza el reemplazo se borra.
 */
@Service()
export class ItineraryStore {
  private readonly api = inject(ItineraryApi);
  private readonly active = inject(ActiveItineraryService);

  private readonly _detail = signal<ItineraryDetail | null>(null);
  private readonly _status = signal<ItineraryStatus>('idle');
  private readonly _error = signal<string | null>(null);
  private readonly _notice = signal<string | null>(null);
  private readonly _optimizing = signal(false);
  private readonly _selectedId = signal<string | null>(null);
  private readonly _removal = signal<PendingRemoval | null>(null);

  readonly status = this._status.asReadonly();
  readonly error = this._error.asReadonly();
  readonly notice = this._notice.asReadonly();
  readonly optimizing = this._optimizing.asReadonly();
  readonly removal = this._removal.asReadonly();
  readonly optimized = computed(() => this._detail()?.optimizedByTsp ?? false);

  readonly summary = computed(() => {
    const detail = this._detail();
    return detail ? toSummary(detail) : null;
  });

  /** Paradas en orden; la que está en la hoja de quitar ya no se muestra. */
  readonly stops = computed<ItineraryStop[]>(() => {
    const detail = this._detail();
    if (!detail) return [];
    const removing = this._removal()?.stop.id;
    return toStops(detail, this._selectedId()).filter((stop) => stop.id !== removing);
  });

  /** Destino de «Cómo llegar»: la parada elegida o, si no hay, la primera. */
  readonly target = computed(() => this.stops().find((stop) => stop.selected) ?? this.stops()[0]);

  /** Abre la ruta `id` o, si no llega, la ruta activa del dispositivo. */
  open(id: string | null): void {
    const target = id ?? this.active.id();
    this._removal.set(null);
    this._notice.set(null);
    this._error.set(null);
    if (!target) {
      this._detail.set(null);
      this._status.set('empty');
      return;
    }
    this._status.set('loading');
    this.api.detail(target).subscribe({
      next: (detail) => {
        this.active.set(detail.id);
        this._detail.set(detail);
        this._status.set('ready');
      },
      error: (error: unknown) => {
        this._detail.set(null);
        if (asApiError(error).status === 404 || asApiError(error).status === 400) {
          // Ruta borrada, de otro dispositivo o id inválido: deja de ser la activa.
          if (this.active.id() === target) this.active.clear();
          this._status.set('empty');
          this._error.set('Esa ruta ya no está disponible.');
          return;
        }
        this._status.set('error');
        this._error.set('No pudimos cargar tu ruta. Revisa tu conexión e inténtalo de nuevo.');
      },
    });
  }

  reload(): void {
    this.open(this._detail()?.id ?? null);
  }

  select(placeId: string): void {
    this._selectedId.set(this._selectedId() === placeId ? null : placeId);
  }

  dismissNotice(): void {
    this._notice.set(null);
    this._error.set(null);
  }

  /** Orden manual (RF-07): se ve al instante y luego llegan los horarios reales. Nunca optimiza. */
  reorder(placeIds: readonly string[]): void {
    const detail = this._detail();
    if (!detail) return;
    const byId = new Map(detail.stops.map((stop) => [stop.placeId, stop]));
    this._detail.set({
      ...detail,
      stops: placeIds.flatMap((placeId, index) => {
        const stop = byId.get(placeId);
        return stop ? [{ ...stop, sortOrder: index + 1 }] : [];
      }),
    });
    this.api.reorder(detail.id, placeIds).subscribe({
      next: (updated) => this._detail.set(updated),
      error: (error: unknown) => this.restore(error, 'No pudimos guardar el nuevo orden.'),
    });
  }

  /** «Optimizar ruta» (RF-08). Si ningún orden cumple los horarios, la ruta queda igual. */
  optimize(): void {
    const detail = this._detail();
    if (!detail || this._optimizing()) return;
    this._optimizing.set(true);
    this._notice.set(null);
    this._error.set(null);
    const before = detail.totals.distanceM;
    this.api.optimize(detail.id).subscribe({
      next: (updated) => {
        this._detail.set(updated);
        this._optimizing.set(false);
        const after = updated.totals.distanceM;
        this._notice.set(
          after < before
            ? `Ruta optimizada: de ${formatDistance(before)} a ${formatDistance(after)}.`
            : 'Tu ruta ya tenía el mejor orden posible.',
        );
      },
      error: (error: unknown) => {
        this._optimizing.set(false);
        this._error.set(
          messageOf(error, 'No pudimos optimizar la ruta. Se conserva el orden actual.'),
        );
      },
    });
  }

  /** T06 · El turista toca la ✕: se oculta la parada y se buscan lugares parecidos. */
  askRemove(stop: ItineraryStop, index: number): void {
    const detail = this._detail();
    if (!detail || this._removal()) return;
    this._removal.set({
      stop,
      index,
      notice: {
        removedName: stop.name,
        newTotalMinutes: Math.max(
          0,
          detail.totals.durationMinutes - stop.visitMinutes - stop.travelMinutes,
        ),
        newTotalMeters: Math.max(0, detail.totals.distanceM - stop.distanceMeters),
      },
      suggestion: undefined,
      message: null,
    });
    this.api.replacements(detail.id, stop.id).subscribe({
      next: ({ candidates, message }) =>
        this.patchRemoval({
          suggestion: candidates[0] ? toSuggestion(candidates[0]) : null,
          message: message ?? null,
        }),
      error: () =>
        this.patchRemoval({ suggestion: null, message: 'No pudimos buscar lugares parecidos.' }),
    });
  }

  /** T06 · «Sí, agregarlo»: el lugar sugerido ocupa la posición de la parada quitada. */
  acceptReplacement(): void {
    const detail = this._detail();
    const removal = this._removal();
    if (!detail || !removal?.suggestion) return;
    this._removal.set(null);
    this.api.replace(detail.id, removal.stop.id, removal.suggestion.id).subscribe({
      next: (updated) => this._detail.set(updated),
      error: (error: unknown) => this.restore(error, 'No pudimos agregar el lugar sugerido.'),
    });
  }

  /** T06 · «No, dejar la ruta así» (o cerrar la hoja): ahora sí se quita la parada en el back. */
  confirmRemoval(): void {
    const detail = this._detail();
    const removal = this._removal();
    if (!detail || !removal) return;
    this._removal.set(null);
    this.api.removeStop(detail.id, removal.stop.id).subscribe({
      next: (updated) => this._detail.set(updated),
      error: (error: unknown) => this.restore(error, 'No pudimos quitar la parada.'),
    });
  }

  /** Enlaces de navegación hacia la parada (RF-11). */
  directions(placeId: string): Observable<StopDirections> | null {
    const detail = this._detail();
    return detail ? this.api.directions(detail.id, placeId) : null;
  }

  showError(message: string): void {
    this._error.set(message);
  }

  private patchRemoval(patch: Partial<PendingRemoval>): void {
    this._removal.update((current) => (current ? { ...current, ...patch } : current));
  }

  /** Un cambio falló: se muestra el motivo y se vuelve a la ruta guardada en el back. */
  private restore(error: unknown, fallback: string): void {
    const detail = this._detail();
    this._error.set(messageOf(error, fallback));
    if (!detail) return;
    this.api.detail(detail.id).subscribe({
      next: (fresh) => this._detail.set(fresh),
      error: () => undefined,
    });
  }
}
