import { Directive } from '@angular/core';

/** Botón secundario (contorno de acción): 48 px, radio 14, borde 1,5 px, ancho completo. */
@Directive({
  selector: 'button[appOutlineButton], a[appOutlineButton]',
  host: {
    class:
      'inline-flex h-12 w-full items-center justify-center gap-2 rounded-btn border-[1.5px] border-brand ' +
      'bg-surface px-5 text-base font-semibold text-brand-deep disabled:cursor-not-allowed disabled:opacity-60',
  },
})
export class OutlineButton {}
