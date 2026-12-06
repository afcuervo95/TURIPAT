import { Component, model } from '@angular/core';

/**
 * Chip seleccionable (intereses, filtros). Es un botón con `aria-pressed`,
 * así que se anuncia como interruptor y funciona con teclado.
 *
 * @example
 * <app-chip [(selected)]="likesCoffee">Café</app-chip>
 */
@Component({
  selector: 'app-chip',
  templateUrl: './chip.html',
  host: { class: 'inline-flex' },
})
export class Chip {
  readonly selected = model(false);

  protected toggle(): void {
    this.selected.update((value) => !value);
  }
}
