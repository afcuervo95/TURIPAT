import { Service, computed, inject, signal } from '@angular/core';
import { ApiError } from '@core/models/api.model';
import { ItinerarySummary } from '@core/models/itinerary.model';
import { ItineraryApi } from '@core/services/itinerary.api';

export type HistoryStatus = 'idle' | 'loading' | 'ready' | 'error';

const LOAD_ERROR = 'No pudimos cargar tus rutas. Revisa tu conexión e inténtalo de nuevo.';
const DELETE_ERROR = 'No pudimos eliminar la ruta. Inténtalo de nuevo.';

const isNotFound = (error: unknown): boolean => (error as Partial<ApiError> | null)?.status === 404;

/** Estado de «Mis rutas» (T12, RF-04): el historial del turista y su eliminación. */
@Service()
export class HistoryStore {
  private readonly api = inject(ItineraryApi);

  private readonly _items = signal<readonly ItinerarySummary[]>([]);
  private readonly _status = signal<HistoryStatus>('idle');
  private readonly _loadError = signal<string | null>(null);
  private readonly _deletingId = signal<string | null>(null);
  private readonly _deleteError = signal<string | null>(null);

  readonly items = this._items.asReadonly();
  readonly status = this._status.asReadonly();
  readonly loadError = this._loadError.asReadonly();
  readonly deletingId = this._deletingId.asReadonly();
  readonly deleteError = this._deleteError.asReadonly();
  readonly isEmpty = computed(() => this._status() === 'ready' && this._items().length === 0);

  load(): void {
    this._status.set('loading');
    this._loadError.set(null);
    this.api.list().subscribe({
      next: (page) => {
        this._items.set(page.items);
        this._status.set('ready');
      },
      error: () => {
        this._loadError.set(LOAD_ERROR);
        this._status.set('error');
      },
    });
  }

  remove(id: string): void {
    if (this._deletingId()) return;
    this._deletingId.set(id);
    this._deleteError.set(null);
    this.api.remove(id).subscribe({
      next: () => {
        this._items.update((items) => items.filter((item) => item.id !== id));
        this._deletingId.set(null);
      },
      error: (error: unknown) => {
        // 404: ya no existe (por ejemplo, se borró desde otro dispositivo); se quita igual.
        if (isNotFound(error)) {
          this._items.update((items) => items.filter((item) => item.id !== id));
        } else {
          this._deleteError.set(DELETE_ERROR);
        }
        this._deletingId.set(null);
      },
    });
  }
}
