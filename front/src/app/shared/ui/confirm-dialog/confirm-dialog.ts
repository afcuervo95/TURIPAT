import {
  AfterViewInit,
  Component,
  ElementRef,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ActionButton } from '../action-button/action-button';
import { Icon, IconName } from '../icon/icon';
import { OutlineButton } from '../outline-button/outline-button';

/** Duración de la animación de salida; la entrada dura 220 ms (ver el `.css`). */
const EXIT_MS = 150;
let nextId = 0;

/**
 * Modal de confirmación centrado: fondo atenuado, tarjeta que sube y se agranda al entrar y se desvanece al
 * salir (sin animación con «reducir movimiento»). Usa `<dialog>` nativo: el foco queda atrapado, Esc cancela
 * y el resto de la página no recibe clics. Se abre al crearse; avisa con `confirmed` o `cancelled` cuando
 * termina de cerrarse. Normalmente se usa a través de `ConfirmService`.
 */
@Component({
  selector: 'app-confirm-dialog',
  imports: [ActionButton, Icon, OutlineButton],
  templateUrl: './confirm-dialog.html',
  styleUrl: './confirm-dialog.css',
})
export class ConfirmDialog implements AfterViewInit {
  readonly title = input.required<string>();
  readonly message = input('');
  readonly confirmLabel = input('Confirmar');
  readonly cancelLabel = input('Cancelar');
  readonly tone = input<'brand' | 'danger'>('brand');
  readonly icon = input<IconName>('logout');

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly closing = signal(false);
  protected readonly titleId = `confirm-title-${nextId}`;
  protected readonly messageId = `confirm-message-${nextId++}`;

  ngAfterViewInit(): void {
    const element = this.dialog().nativeElement;
    // Sin `showModal` (entornos de prueba) se abre en línea, sin fondo.
    if (typeof element.showModal === 'function') element.showModal();
    else element.setAttribute('open', '');
  }

  protected cancel(event?: Event): void {
    // Esc dispara `cancel`: se frena el cierre inmediato para poder animar la salida.
    event?.preventDefault();
    this.finish(false);
  }

  protected confirm(): void {
    this.finish(true);
  }

  protected onBackdropClick(event: MouseEvent): void {
    // El clic en el fondo cae sobre el propio <dialog>; dentro de la tarjeta cae en sus hijos.
    if (event.target === this.dialog().nativeElement) this.cancel();
  }

  private finish(result: boolean): void {
    if (this.closing()) return;
    this.closing.set(true);
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    setTimeout(
      () => {
        const element = this.dialog().nativeElement;
        if (typeof element.close === 'function') element.close();
        (result ? this.confirmed : this.cancelled).emit();
      },
      reduceMotion ? 0 : EXIT_MS,
    );
  }
}
