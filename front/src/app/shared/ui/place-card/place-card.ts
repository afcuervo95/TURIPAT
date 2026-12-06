import { NgTemplateOutlet } from '@angular/common';
import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PlaceSummary } from '@shared/models/place-summary.model';

/**
 * Fila de un lugar: ícono, nombre, categoría, distancia y etiqueta «Menos concurrido».
 * Con `link`, toda la fila es un enlace (área táctil grande y accesible).
 *
 * @example
 * <app-place-card [place]="place" [link]="['/place', place.id]" />
 */
@Component({
  selector: 'app-place-card',
  imports: [RouterLink, NgTemplateOutlet],
  templateUrl: './place-card.html',
  host: { class: 'block' },
})
export class PlaceCard {
  readonly place = input.required<PlaceSummary>();
  readonly link = input<string | readonly (string | number)[] | null>(null);
}
