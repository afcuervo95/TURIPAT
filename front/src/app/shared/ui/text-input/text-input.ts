import { Directive } from '@angular/core';

/** Campo de texto del sistema de diseño: 48 px, radio 12, borde 1,5 px, texto 16 px (evita el zoom en iOS). */
@Directive({
  selector: 'input[appTextInput]',
  host: {
    class:
      'h-12 w-full rounded-field border-[1.5px] border-field bg-surface px-3.5 text-base text-ink ' +
      'placeholder:text-field aria-[invalid=true]:border-danger',
  },
})
export class TextInput {}
