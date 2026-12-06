import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TouristBottomNav } from './tourist-bottom-nav/tourist-bottom-nav';
import { TOURIST_NAV_ITEMS } from './tourist-nav';

/**
 * Cascarón del turista (raíz de la app): contenido arriba y barra de navegación inferior fija.
 * Sin login obligatorio (RF-02). Las páginas de cada módulo van en el `<router-outlet>`.
 */
@Component({
  selector: 'app-tourist-layout',
  imports: [RouterOutlet, TouristBottomNav],
  templateUrl: './tourist-layout.html',
})
export class TouristLayout {
  protected readonly items = TOURIST_NAV_ITEMS;
}
