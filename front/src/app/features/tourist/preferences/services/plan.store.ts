import { Service, computed, inject, signal } from '@angular/core';
import { Observable, Subscription, map, tap } from 'rxjs';
import { ApiError } from '@core/models/api.model';
import { CatalogCategory } from '@core/models/catalog.model';
import { RouteOption, RoutePlanRequest, RouteSuggestions } from '@core/models/itinerary.model';
import { ActiveItineraryService } from '@core/services/active-itinerary';
import { CatalogApi } from '@core/services/catalog.api';
import { ItineraryApi } from '@core/services/itinerary.api';

export type PlanStep = 'form' | 'generating' | 'options';

const NOT_ENOUGH_PLACES =
  'Con ese horario e intereses no hay lugares abiertos suficientes para dos rutas. Amplía el horario o elige más intereses.';

/**
 * «Armar mi ruta» (T03 → T13 → T04, RF-05/06): carga los intereses del catálogo, pide al back
 * las dos rutas sugeridas y guarda la elegida en la cuenta o en el dispositivo (RF-01/03).
 */
@Service()
export class PlanStore {
  private readonly catalog = inject(CatalogApi);
  private readonly itineraries = inject(ItineraryApi);
  private readonly active = inject(ActiveItineraryService);

  private readonly _categories = signal<readonly CatalogCategory[]>([]);
  private readonly _categoriesStatus = signal<'loading' | 'ready' | 'error'>('loading');
  private readonly _step = signal<PlanStep>('form');
  private readonly _suggestions = signal<RouteSuggestions | null>(null);
  private readonly _error = signal<string | null>(null);
  private readonly _saving = signal<RouteOption['key'] | null>(null);
  private generating: Subscription | null = null;

  readonly categories = this._categories.asReadonly();
  readonly categoriesStatus = this._categoriesStatus.asReadonly();
  readonly step = this._step.asReadonly();
  readonly error = this._error.asReadonly();
  readonly saving = this._saving.asReadonly();
  readonly options = computed(() => this._suggestions()?.options ?? []);

  loadCategories(): void {
    this._categoriesStatus.set('loading');
    this.catalog.categories().subscribe({
      next: (categories) => {
        this._categories.set(categories);
        this._categoriesStatus.set('ready');
      },
      error: () => this._categoriesStatus.set('error'),
    });
  }

  /** T13 · «Armando tus rutas»: pide las dos rutas al back (no guarda nada todavía). */
  generate(request: RoutePlanRequest): void {
    this.cancel();
    this._error.set(null);
    this._step.set('generating');
    this.generating = this.itineraries.suggest(request).subscribe({
      next: (suggestions) => {
        this._suggestions.set(suggestions);
        this._step.set('options');
        this.generating = null;
      },
      error: (error: unknown) => {
        const { status, message } = (error ?? {}) as Partial<ApiError>;
        this._error.set(
          status === 422
            ? NOT_ENOUGH_PLACES
            : status === 400 && message
              ? message
              : 'No pudimos armar tus rutas. Revisa tu conexión e inténtalo de nuevo.',
        );
        this._step.set('form');
        this.generating = null;
      },
    });
  }

  /** Cancela la generación en curso y vuelve al formulario. */
  cancel(): void {
    this.generating?.unsubscribe();
    this.generating = null;
    if (this._step() === 'generating') this._step.set('form');
  }

  /** Vuelve del T04 al formulario para cambiar horario o intereses. */
  edit(): void {
    this._step.set('form');
  }

  /**
   * Guarda la opción elegida como ruta del turista y la deja activa en el dispositivo.
   * Devuelve el id para abrirla en el mapa.
   */
  choose(key: RouteOption['key']): Observable<string> {
    const suggestions = this._suggestions();
    const option = suggestions?.options.find((candidate) => candidate.key === key);
    if (!suggestions || !option) throw new Error(`No hay una opción ${key} para guardar`);

    this._saving.set(key);
    this._error.set(null);
    const { date, startTime, endTime, interests, originLocation } = suggestions.parameters;
    return this.itineraries
      .save({
        clientId: crypto.randomUUID(),
        title: option.label,
        parameters: {
          date,
          startTime,
          endTime,
          interests,
          ...(originLocation && { originLocation }),
        },
        stops: option.stops.map((stop) => ({ placeId: stop.placeId })),
      })
      .pipe(
        tap({
          next: (detail) => {
            this.active.set(detail.id);
            this._saving.set(null);
          },
          error: () => {
            this._saving.set(null);
            this._error.set('No pudimos guardar tu ruta. Inténtalo de nuevo.');
          },
        }),
        map((detail) => detail.id),
      );
  }
}
