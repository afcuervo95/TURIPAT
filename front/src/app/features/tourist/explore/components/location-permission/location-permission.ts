import { Component, input, output } from '@angular/core';
import { Button } from '@shared/ui/button/button';

/** Contenido del aviso de ubicación (Mockup 04 · T02). Va dentro de un `<app-sheet>`. */
@Component({
  selector: 'app-location-permission',
  imports: [Button],
  templateUrl: './location-permission.html',
})
export class LocationPermission {
  /** `id` del título, para que la hoja lo use en `aria-labelledby`. */
  readonly titleId = input.required<string>();

  readonly allow = output<void>();
  readonly dismiss = output<void>();
}
