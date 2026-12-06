import { Component } from '@angular/core';
import { Icon } from '@shared/ui/icon/icon';
import { Sun } from '@shared/ui/sun/sun';
import { BenefitList } from '../benefit-list/benefit-list';

/**
 * Panel de marca del registro (M01). Según la guía de diseño es una columna de 520 px a la izquierda en
 * escritorio (≥ 1200) y un banner arriba en tableta (300 px) y móvil (280 px); los beneficios solo van
 * aquí en escritorio (en tableta van en una tarjeta aparte y en móvil no se muestran).
 */
@Component({
  selector: 'app-brand-panel',
  imports: [Icon, Sun, BenefitList],
  templateUrl: './brand-panel.html',
  host: {
    class:
      'relative block h-[280px] flex-none overflow-hidden bg-linear-160 from-sea-bright to-sea px-4 py-5 text-white ' +
      'md:max-[1199px]:h-[300px] md:max-[1199px]:px-10 md:max-[1199px]:py-9 ' +
      'min-[1200px]:h-auto min-[1200px]:w-[520px] min-[1200px]:p-14',
  },
})
export class BrandPanel {}
