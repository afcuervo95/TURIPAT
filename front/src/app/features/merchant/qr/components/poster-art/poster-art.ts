import { Component } from '@angular/core';

/** Marcas del tronco de la palma, una cada 15 unidades hacia arriba. */
const TRUNK_TICKS = Array.from({ length: 11 }, (_, index) => `M-2 ${-15 * (index + 1)} H3`).join(
  ' ',
);

/** Franja de rombos del borde inferior: un solo trazo con un rombo cada 16 px. */
const DIAMONDS = Array.from({ length: 10 }, (_, index) => {
  const x = 8 + index * 16;
  return `M${x} 0 L${x + 4} 4 L${x} 8 L${x - 4} 4Z`;
}).join(' ');

/**
 * Ilustración del cartel del QR (M05): el patrimonio de Pereira con una casa, una palma, el sol y
 * una franja de rombos, en línea crema sobre turquesa (viewBox 170 × 96, igual que el mockup). Se
 * pinta sobre el fondo turquesa del contenedor. Es decorativa: va oculta para lectores de pantalla.
 */
@Component({
  selector: 'app-poster-art',
  templateUrl: './poster-art.html',
  host: { class: 'block', 'aria-hidden': 'true' },
})
export class PosterArt {
  protected readonly trunkTicks = TRUNK_TICKS;
  protected readonly diamonds = DIAMONDS;
}
