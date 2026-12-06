import { Component, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';

/**
 * Encabezado de pantalla con botón «Volver», título y subtítulo opcional.
 *
 * - Con `backLink`, el botón es un enlace (navegación normal).
 * - Sin `backLink`, emite `back` para que la página decida qué hacer.
 * - Con `[showBack]="false"`, no muestra el botón.
 *
 * @example
 * <app-page-header heading="Tu recorrido" backLink="/" />
 * <app-page-header heading="Armando tus rutas" subtitle="10:00 a. m. – 4:00 p. m." (back)="cancel()" />
 */
@Component({
  selector: 'app-page-header',
  imports: [RouterLink, NgTemplateOutlet],
  templateUrl: './page-header.html',
})
export class PageHeader {
  readonly heading = input.required<string>();
  readonly subtitle = input<string | null>(null);
  readonly backLink = input<string | null>(null);
  readonly backLabel = input('Volver');
  readonly showBack = input(true);

  readonly back = output<void>();
}
