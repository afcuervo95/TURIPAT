import { Component, input } from '@angular/core';

/**
 * Etiqueta + control + mensaje de error. El control (un `<input appTextInput>`) se proyecta y debe
 * llevar `id="{{ fieldId }}"`; el mensaje de error queda en `{{ fieldId }}-error` para `aria-describedby`.
 */
@Component({
  selector: 'app-labeled-field',
  templateUrl: './labeled-field.html',
})
export class LabeledField {
  readonly label = input.required<string>();
  readonly fieldId = input.required<string>();
  readonly error = input<string | null>(null);
  /** Texto de ayuda bajo el campo (13 px); se oculta cuando hay un error. */
  readonly hint = input<string | null>(null);
}
