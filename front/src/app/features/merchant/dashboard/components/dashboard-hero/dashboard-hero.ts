import { Component, computed, input } from '@angular/core';
import { HeroArt } from '../hero-art/hero-art';
import { formatLongDate, heroMessage } from '../../utils/format';

/**
 * Cabecera turquesa del Resumen (M03): fecha, saludo y una frase sobre la semana del comercio.
 * Alto 200 px en móvil y 170 px desde tableta; el texto se estrecha para no pisar la ilustración.
 */
@Component({
  selector: 'app-dashboard-hero',
  imports: [HeroArt],
  templateUrl: './dashboard-hero.html',
  host: {
    class:
      'gradient-sea relative block h-50 overflow-hidden rounded-[20px] p-5 text-white md:h-42.5 md:px-8 md:py-7',
  },
})
export class DashboardHero {
  /** Nombre del negocio para el saludo. */
  readonly name = input.required<string>();
  /** Día de negocio actual «AAAA-MM-DD». */
  readonly today = input.required<string>();
  readonly hasPlace = input.required<boolean>();
  /** Visitas de los últimos 7 días. */
  readonly visits = input.required<number>();

  protected readonly dateLabel = computed(() => formatLongDate(this.today()));
  protected readonly message = computed(() => heroMessage(this.hasPlace(), this.visits()));
}
