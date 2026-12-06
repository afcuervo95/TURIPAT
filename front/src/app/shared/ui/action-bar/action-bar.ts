import { Component, input } from '@angular/core';

/**
 * Bloque de acciones al final del contenido de una pantalla: «Generar rutas»,
 * «Cancelar», «Elegir la opción A», «Cómo llegar · Obtener cupón»…
 *
 * Va dentro de la página (no flota). Proyecta los botones (usa `appButton`):
 * en móvil se reparten el ancho; en PC se alinean a la derecha con un ancho cómodo
 * y el texto de ayuda (`hint`) queda a la izquierda.
 *
 * @example
 * <app-action-bar hint="Verás al menos 2 opciones.">
 *   <button appButton type="submit" form="preferences-form">Generar rutas</button>
 * </app-action-bar>
 */
@Component({
  selector: 'app-action-bar',
  templateUrl: './action-bar.html',
  host: { class: 'block' },
})
export class ActionBar {
  readonly hint = input<string | null>(null);
}
