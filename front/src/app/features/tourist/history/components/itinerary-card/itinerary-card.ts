import { Component, computed, input, output } from '@angular/core';
import { Badge } from '@shared/ui/badge/badge';
import { Icon } from '@shared/ui/icon/icon';
import { Illustration } from '@shared/ui/illustration/illustration';
import { formatDistance } from '@shared/utils/format-distance';
import { formatDuration } from '@shared/utils/format-duration';
import { SavedItinerary } from '../../models/history.model';

/** Tarjeta de itinerario guardado (T12 · Mockup 16). */
@Component({
  selector: 'app-itinerary-card',
  imports: [Badge, Icon, Illustration],
  templateUrl: './itinerary-card.html',
  host: {
    class: 'block',
  },
})
export class ItineraryCard {
  /** Itinerario a mostrar. */
  readonly itinerary = input.required<SavedItinerary>();

  /** Se emite al abrir el itinerario (seguir o cargar en el mapa). */
  readonly open = output<void>();

  /** Se emite al eliminar el itinerario. */
  readonly remove = output<void>();

  protected readonly meta = computed(() => {
    const itinerary = this.itinerary();
    const parts = [
      itinerary.dateLabel,
      `${itinerary.stopCount} paradas`,
      formatDuration(itinerary.durationMinutes),
    ];
    if (itinerary.distanceMeters !== null) {
      parts.push(formatDistance(itinerary.distanceMeters));
    }
    return parts.join(' · ');
  });

  protected readonly actionLabel = computed(() =>
    this.itinerary().active ? 'Seguir en el mapa' : 'Cargar en el mapa',
  );

  protected readonly actionClasses = computed(() =>
    this.itinerary().active
      ? 'gradient-action text-white'
      : 'border-[1.5px] border-brand bg-surface text-brand-deep',
  );
}
