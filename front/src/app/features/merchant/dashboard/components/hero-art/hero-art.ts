import { Component } from '@angular/core';

/** Franja de rombos del borde inferior: un solo trazo con `count` rombos cada 16 px. */
const diamonds = (count: number): string =>
  Array.from({ length: count }, (_, index) => {
    const x = 8 + index * 16;
    return `M${x} 0 L${x + 4} 4 L${x} 8 L${x - 4} 4Z`;
  }).join(' ');

/**
 * Ilustración del hero del Resumen (M03): sol, taza de café, camión de carga y montañas, en línea
 * crema sobre turquesa. Se ancla abajo a la derecha del hero. Hay tres composiciones, una por
 * tamaño como en los mockups: compacta (móvil), tableta (sol y camión) y ancha (escritorio).
 * Es decorativa: va oculta para lectores de pantalla.
 */
@Component({
  selector: 'app-hero-art',
  templateUrl: './hero-art.html',
  host: {
    class: 'pointer-events-none absolute inset-0 block overflow-hidden',
    'aria-hidden': 'true',
  },
})
export class HeroArt {
  protected readonly tabletDiamonds = diamonds(43);
  protected readonly wideDiamonds = diamonds(60);
  protected readonly compactDiamonds = diamonds(22);
}
