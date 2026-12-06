import { Component, input, output } from '@angular/core';
import { Button } from '@shared/ui/button/button';
import { Icon } from '@shared/ui/icon/icon';

/**
 * Tarjeta del QR del local (M05): la imagen, el nombre y el ID del local, y los dos botones de
 * descarga. Es presentacional: la página decide qué hacer con cada botón.
 */
@Component({
  selector: 'app-qr-card',
  imports: [Button, Icon],
  templateUrl: './qr-card.html',
  host: {
    class: 'flex flex-col items-center gap-4 rounded-card border border-line bg-surface p-4 md:p-5',
  },
})
export class QrCard {
  readonly name = input.required<string>();
  /** «ID del local», ej. `CER-0042`. */
  readonly shortCode = input.required<string>();
  /** URL de la imagen del QR; `null` mientras llega (se ve un esqueleto). */
  readonly imageUrl = input<string | null>(null);
  /** El cartel PDF se está descargando: bloquea su botón. */
  readonly posterBusy = input(false);

  readonly downloadPng = output();
  readonly downloadPoster = output();
}
