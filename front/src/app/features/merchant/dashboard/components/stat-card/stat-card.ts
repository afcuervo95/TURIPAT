import { Component, input } from '@angular/core';

/** Tarjeta de cifra del Resumen (M03): etiqueta en mayúsculas, número grande y una línea de contexto. */
@Component({
  selector: 'app-stat-card',
  templateUrl: './stat-card.html',
  host: {
    class:
      'block rounded-card border border-line bg-surface p-4 transition duration-200 md:p-5 ' +
      'hover:-translate-y-0.5 hover:shadow-[0_8px_20px_rgb(25_19_10/0.08)]',
  },
})
export class StatCard {
  readonly label = input.required<string>();
  /** Ya formateado (separador de miles, coma decimal). */
  readonly value = input.required<string>();
  readonly hint = input.required<string>();
}
