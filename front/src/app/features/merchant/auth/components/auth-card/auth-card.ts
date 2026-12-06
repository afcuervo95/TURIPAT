import { Component } from '@angular/core';
import { Icon } from '@shared/ui/icon/icon';

/** Tarjeta blanca con franja de color y marca «Turismo Patrimonial · Comercios». Usada por ingreso y registro. */
@Component({
  selector: 'app-auth-card',
  imports: [Icon],
  templateUrl: './auth-card.html',
  host: { class: 'block w-full md:w-[440px]' },
})
export class AuthCard {}
