import { Component, input } from '@angular/core';

export type IconName =
  | 'back'
  | 'bell'
  | 'book'
  | 'chart'
  | 'check'
  | 'chevron-left'
  | 'close'
  | 'coffee'
  | 'compass'
  | 'download'
  | 'edit'
  | 'face'
  | 'grid'
  | 'grip'
  | 'history'
  | 'home'
  | 'info'
  | 'leaf'
  | 'lock'
  | 'logout'
  | 'menu'
  | 'navigate'
  | 'optimize'
  | 'pin'
  | 'plus'
  | 'qr'
  | 'route'
  | 'scan'
  | 'shield'
  | 'star'
  | 'store'
  | 'temple'
  | 'ticket'
  | 'trash'
  | 'user'
  | 'utensils';

/**
 * Ícono de trazo 1,75 px sobre 24 px (guía de diseño · Mockup 01).
 * Catálogo único compartido: reúne los íconos del turista/admin y los del
 * panel del comercio. El tamaño se da con el input `size` (px) o con clases
 * CSS (p. ej. `size-5`); si no se da, usa 20 px por defecto.
 */
@Component({
  selector: 'app-icon',
  templateUrl: './icon.html',
  host: {
    class: 'inline-block',
    'aria-hidden': 'true',
    '[style.width]': 'size() || null',
    '[style.height]': 'size() || null',
  },
})
export class Icon {
  /** Nombre del ícono (catálogo del sistema de diseño). */
  readonly name = input.required<IconName>();

  /** Tamaño en px. Si se omite, manda la clase CSS o el 20 px por defecto. */
  readonly size = input('');
}
