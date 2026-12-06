import { Component } from '@angular/core';
import { PosterArt } from '../poster-art/poster-art';

/**
 * Tarjeta «Cartel listo para imprimir» (M05): una miniatura del cartel que trae el PDF y una
 * línea que explica qué incluye. La miniatura es ilustrativa (el QR de 64 px es un patrón de
 * relleno), no el QR real del local.
 */
@Component({
  selector: 'app-poster-preview',
  imports: [PosterArt],
  templateUrl: './poster-preview.html',
  host: {
    // Debajo de 480 px la miniatura y el texto no caben en fila: se apilan (el mockup no trae móvil).
    class:
      'flex items-center gap-5 rounded-card border border-[#F4C9AE] bg-[#FFF8F2] p-4 max-[480px]:flex-col max-[480px]:items-start md:p-5',
  },
})
export class PosterPreview {}
