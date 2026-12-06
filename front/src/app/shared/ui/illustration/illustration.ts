import { Component, input } from '@angular/core';

export type IllustrationKind = 'temple' | 'coffee' | 'mountains';

/**
 * Miniatura ilustrada del sistema de diseño (Mockup 02 · grabado a línea de
 * 1,3 px en crema sobre turquesa). El color solo va en acentos.
 * El tamaño lo fija el consumidor con clases en el host (ej. h-[52px] w-[52px]).
 */
@Component({
  selector: 'app-illustration',
  templateUrl: './illustration.html',
  host: {
    class: 'block',
  },
})
export class Illustration {
  /** Ilustración del catálogo del sistema de diseño. */
  readonly kind = input.required<IllustrationKind>();
}
