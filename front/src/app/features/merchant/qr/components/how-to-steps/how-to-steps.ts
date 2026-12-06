import { Component } from '@angular/core';

/** Los 3 pasos de «Cómo usarlo» (M05), tal cual el mockup. */
const STEPS = [
  'Descarga el PNG o el PDF e imprímelo en tamaño media carta o mayor.',
  'Ponlo en un lugar visible, a la altura de los ojos y con buena luz, cerca de la entrada o de la caja.',
  'El turista lo escanea con la cámara de la app. Solo cuenta si está a menos de 50 m de tu local.',
] as const;

/** Tarjeta «Cómo usarlo» de la pantalla del código QR (M05). Texto fijo, sin datos. */
@Component({
  selector: 'app-how-to-steps',
  templateUrl: './how-to-steps.html',
  host: {
    class: 'flex flex-col gap-4 rounded-card border border-line bg-surface p-4 md:p-5',
  },
})
export class HowToSteps {
  protected readonly steps = STEPS;
}
