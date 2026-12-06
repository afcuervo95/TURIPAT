import { Component, computed, input, output } from '@angular/core';
import { Icon } from '@shared/ui/icon/icon';
import { formatDistance } from '@shared/utils/format-distance';
import { ItineraryStop } from '../../models/itinerary.model';

/** Fila de parada del itinerario (T05 · Mockup 08). */
@Component({
  selector: 'app-stop-card',
  imports: [Icon],
  templateUrl: './stop-card.html',
})
export class StopCard {
  /** Parada a mostrar. */
  readonly stop = input.required<ItineraryStop>();

  /** Orden de la parada en la ruta (1-based). */
  readonly order = input.required<number>();

  /** Se emite al pulsar «Quitar parada» (abre la hoja de reemplazo, T06). */
  readonly remove = output<void>();

  /** Se emite al pulsar el asa de arrastre para reordenar (RF-07). */
  readonly grab = output<PointerEvent>();

  /** Se emite con las teclas ↑/↓ del asa para reordenar sin ratón (RF-07). */
  readonly move = output<-1 | 1>();

  /** Se emite al tocar la parada: la elige como destino de «Cómo llegar». */
  readonly choose = output<void>();

  /** «10:35 · Museos y cultura · 40 min · 600 m» (lo que falte se omite). */
  protected readonly meta = computed(() => {
    const stop = this.stop();
    const parts = [
      stop.arrivalTime ?? '',
      stop.category,
      `${stop.visitMinutes} min`,
      stop.distanceMeters > 0 ? formatDistance(stop.distanceMeters) : '',
    ];
    if (stop.quiet) {
      parts.push('Lugar tranquilo');
    }
    return parts.filter((part) => part !== '').join(' · ');
  });
}
