import { Component, computed, input } from '@angular/core';

/**
 * Sol de la guía de diseño: disco con degradado que late (5 s) y aro punteado que gira (60 s).
 * El color del aro es el color del texto (`text-sea/55`); posición y tamaño los pone quien lo usa.
 * Va fuera de las ilustraciones para que no se recorte al escalarlas.
 */
/** Cada sol necesita su propio id de degradado: si dos comparten id y el primero está oculto, el otro no pinta. */
let nextId = 0;

@Component({
  selector: 'app-sun',
  templateUrl: './sun.html',
  host: { class: 'pointer-events-none absolute', 'aria-hidden': 'true' },
})
export class Sun {
  readonly radius = input(34);
  readonly ring = input(42);

  protected readonly gradientId = `app-sun-gradient-${nextId++}`;

  protected readonly viewBox = computed(
    () => `${-this.ring()} ${-this.ring()} ${this.ring() * 2} ${this.ring() * 2}`,
  );
}
