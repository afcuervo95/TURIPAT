import { Component, computed, input } from '@angular/core';
import { DailyVisits } from '../../models/dashboard.model';
import { chartScale, topDayIndexes } from '../../utils/chart-scale';
import { WEEKDAY_SHORT, formatCount } from '../../utils/format';

interface Gridline {
  label: number;
  /** Altura de la línea sobre la base del área de la gráfica, en %. */
  bottom: number;
}

interface Bar {
  label: string;
  visits: number;
  /** Altura de la barra en % del área de la gráfica. */
  height: number;
  /** Una de las 3 barras más altas: lleva el degradado de acción. */
  highlighted: boolean;
}

/**
 * Gráfica «Visitas por día» del Resumen (M03): siete barras (la más antigua primero), eje Y de 5
 * marcas y las tres barras más altas resaltadas. Se dibuja con HTML y CSS (no con un SVG
 * escalado) para que las etiquetas conserven 12 px legibles en cualquier ancho. Para lectores de
 * pantalla es una sola imagen con todos los valores en su etiqueta.
 */
@Component({
  selector: 'app-visits-chart',
  templateUrl: './visits-chart.html',
  host: {
    class: 'flex flex-col gap-3 rounded-card border border-line bg-surface p-4 md:p-5',
  },
})
export class VisitsChart {
  /** Siete días, el más antiguo primero. */
  readonly days = input.required<DailyVisits[]>();

  private readonly scale = computed(() =>
    chartScale(Math.max(0, ...this.days().map((day) => day.visits))),
  );

  protected readonly gridlines = computed<Gridline[]>(() => {
    const { ticks, ceiling } = this.scale();
    return ticks.map((tick) => ({ label: tick, bottom: (tick / ceiling) * 100 }));
  });

  protected readonly bars = computed<Bar[]>(() => {
    const days = this.days();
    const { ceiling } = this.scale();
    const highlighted = topDayIndexes(days.map((day) => day.visits));
    return days.map((day, index) => ({
      label: WEEKDAY_SHORT[day.weekday - 1] ?? '',
      visits: day.visits,
      height: (day.visits / ceiling) * 100,
      highlighted: highlighted.has(index),
    }));
  });

  protected readonly isEmpty = computed(() => this.days().every((day) => day.visits === 0));

  protected readonly description = computed(() => {
    const values = this.days().map((day) => formatCount(day.visits));
    const last = values.pop();
    return values.length === 0
      ? `Visitas por día: ${last ?? 0}`
      : `Visitas por día: ${values.join(', ')} y ${last}`;
  });
}
