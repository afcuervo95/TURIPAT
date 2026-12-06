import { Component, computed, input, output } from '@angular/core';
import { Badge } from '@shared/ui/badge/badge';
import { Icon } from '@shared/ui/icon/icon';
import { formatDistance } from '@shared/utils/format-distance';
import { formatDuration } from '@shared/utils/format-duration';
import { PlaceSuggestion, RemoveNotice } from '../../models/itinerary.model';

/**
 * Hoja inferior tras quitar una parada: confirma la eliminación y ofrece un lugar parecido
 * (T06 · Mockup 09). Rechazar el reemplazo no agrega nada (RF-10).
 */
@Component({
  selector: 'app-replace-sheet',
  imports: [Icon, Badge],
  templateUrl: './replace-sheet.html',
  host: {
    '(keydown.escape)': 'dismiss.emit()',
  },
})
export class ReplaceSheet {
  /** Aviso con el nuevo tiempo y distancia (estimados) de la ruta. */
  readonly notice = input.required<RemoveNotice>();

  /** Lugar sugerido; `undefined` mientras se busca y `null` si no hay ninguno. */
  readonly suggestion = input<PlaceSuggestion | null | undefined>(undefined);

  /** Explicación del back cuando no hay sugerencias. */
  readonly message = input<string | null>(null);

  /** El turista acepta el lugar sugerido. */
  readonly accept = output<void>();

  /** El turista rechaza la sugerencia o cierra la hoja. */
  readonly dismiss = output<void>();

  protected readonly newDuration = computed(() => formatDuration(this.notice().newTotalMinutes));
  protected readonly newDistance = computed(() => formatDistance(this.notice().newTotalMeters));

  protected readonly searching = computed(() => this.suggestion() === undefined);

  protected readonly suggestionMeta = computed(() => {
    const suggestion = this.suggestion();
    if (!suggestion) return '';
    return [
      suggestion.category,
      formatDistance(suggestion.distanceMeters),
      `${suggestion.visitMinutes} min`,
    ]
      .filter((part) => part !== '')
      .join(' · ');
  });

  /** «… de Museos y cultura, que…» si se conoce la categoría. */
  protected readonly lead = computed(() => {
    const category = this.suggestion()?.category;
    return category
      ? `Te sugerimos uno cercano, de ${category.toLowerCase()}, que está abierto en tu horario.`
      : 'Te sugerimos uno cercano y parecido, que está abierto en tu horario.';
  });
}
