import { Directive } from '@angular/core';

/** Botón primario: degradado de acción, 48 px, radio 14, ancho completo. */
@Directive({
  selector: 'button[appActionButton], a[appActionButton]',
  host: {
    class:
      'gradient-action inline-flex h-12 w-full items-center justify-center gap-2 rounded-btn px-5 ' +
      'text-base font-semibold text-white shadow-[0_2px_0_rgb(154_52_18/0.25)] ' +
      'disabled:cursor-not-allowed disabled:opacity-60',
  },
})
export class ActionButton {}
