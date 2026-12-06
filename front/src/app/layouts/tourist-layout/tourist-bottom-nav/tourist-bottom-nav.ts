import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Icon } from '@shared/ui/icon/icon';
import { TouristNavItem } from '../tourist-nav';

/**
 * Barra de navegación inferior del turista (mockups T01, T05, T10, T12): 68 px, fondo blanco, pestañas
 * con ícono y nombre, la activa en naranja y negrita. Las pestañas miden hasta 128 px y quedan agrupadas
 * y centradas (en móvil con 4 pestañas se reparten el ancho, igual que el mockup).
 * Al pasar el cursor (o enfocar con teclado) el ícono sube 2 px, aparece un halo suave detrás y el nombre
 * toma el color de acción; al presionar se encoge un poco. Todo en 0,2 s y se apaga con «reducir movimiento».
 */
@Component({
  selector: 'app-tourist-bottom-nav',
  imports: [RouterLink, RouterLinkActive, Icon],
  templateUrl: './tourist-bottom-nav.html',
  host: { class: 'fixed inset-x-0 bottom-0 z-20 block' },
})
export class TouristBottomNav {
  readonly items = input.required<readonly TouristNavItem[]>();
}
