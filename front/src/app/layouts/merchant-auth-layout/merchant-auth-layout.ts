import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthScene } from './auth-scene/auth-scene';

/** Cascarón del ingreso y registro del comercio: fondo de tejido, ilustración y contenido centrado. */
@Component({
  selector: 'app-merchant-auth-layout',
  imports: [RouterOutlet, AuthScene],
  templateUrl: './merchant-auth-layout.html',
})
export class MerchantAuthLayout {}
