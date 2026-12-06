import { Component } from '@angular/core';
import { Sun } from '@shared/ui/sun/sun';

/** Ilustración de fondo del ingreso (guía de diseño, «Ilustración, fondos y movimiento»). */
@Component({
  selector: 'app-auth-scene',
  imports: [Sun],
  templateUrl: './auth-scene.html',
  host: { class: 'pointer-events-none absolute inset-0', 'aria-hidden': 'true' },
})
export class AuthScene {}
