import { Component, computed, input, output } from '@angular/core';
import { RouteOption } from '@core/models/itinerary.model';
import { formatDistance } from '@shared/utils/distance';
import { formatDuration } from '@shared/utils/time';

/**
 * Tarjeta seleccionable de una ruta sugerida (T04 · Mockup 07): ilustración, nombre,
 * duración, paradas, distancia, orden de paradas y etiquetas.
 */
@Component({
  selector: 'app-route-option-card',
  templateUrl: './route-option-card.html',
  host: { class: 'block' },
})
export class RouteOptionCard {
  readonly option = input.required<RouteOption>();
  readonly selected = input(false);
  /** Mientras se guarda una opción no se puede cambiar la selección. */
  readonly disabled = input(false);

  readonly choose = output<void>();

  protected readonly duration = computed(() => formatDuration(this.option().totals.durationMinutes));
  protected readonly distance = computed(() => formatDistance(this.option().totals.distanceM));
  protected readonly stops = computed(() =>
    [...this.option().stops].sort((a, b) => a.sortOrder - b.sortOrder),
  );
  protected readonly quietLabel = computed(() => {
    const count = this.option().quietPlacesCount;
    return count === 1 ? '1 lugar tranquilo' : `${count} lugares tranquilos`;
  });
}
