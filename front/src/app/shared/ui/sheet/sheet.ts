import { Component, ElementRef, effect, input, model, viewChild } from '@angular/core';

/**
 * Hoja inferior en móvil y diálogo centrado en PC (lg), sobre `<dialog>` nativo.
 *
 * Accesibilidad que da el `<dialog>` modal del navegador:
 * - el foco entra al diálogo al abrir y vuelve al elemento anterior al cerrar;
 * - el resto de la página queda inerte (no se puede tabular fuera);
 * - Escape cierra.
 * Además, tocar el fondo oscuro también cierra.
 *
 * @example
 * <app-sheet [(open)]="showPermission" labelledBy="permiso-titulo">
 *   <h2 id="permiso-titulo">¿Usamos tu ubicación?</h2>
 *   ...
 * </app-sheet>
 */
@Component({
  selector: 'app-sheet',
  templateUrl: './sheet.html',
})
export class Sheet {
  readonly open = model(false);
  /** `id` del título dentro del contenido, para que el lector de pantalla lo anuncie. */
  readonly labelledBy = input.required<string>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  // Sincroniza el signal `open` con el estado del <dialog> (efecto sobre el DOM).
  private readonly syncDialog = effect(() => {
    const element = this.dialog().nativeElement;
    if (this.open() && !element.open) {
      if (typeof element.showModal === 'function') {
        element.showModal();
      } else {
        element.setAttribute('open', '');
      }
    } else if (!this.open() && element.open) {
      element.close();
    }
  });

  /** El navegador cerró el diálogo (Escape o `close()`): reflejarlo en el signal. */
  protected onClose(): void {
    this.open.set(false);
  }

  /** Un clic directo sobre el <dialog> (no sobre su contenido) es un clic en el fondo. */
  protected onDialogClick(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) {
      this.open.set(false);
    }
  }
}
