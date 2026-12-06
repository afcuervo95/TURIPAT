import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnDestroy,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Html5Qrcode } from 'html5-qrcode';
import { Icon } from '@shared/ui/icon/icon';
import { Notice } from '@shared/ui/notice/notice';

/**
 * Escáner QR con la cámara (M07 · «Escanear con la cámara»). Muestra la cámara en un
 * diálogo, emite el código leído y se detiene al cerrar. Si la cámara no está
 * disponible, avisa para escribir el código a mano.
 */
@Component({
  selector: 'app-qr-scanner',
  imports: [Icon, Notice],
  templateUrl: './qr-scanner.html',
})
export class QrScanner implements AfterViewInit, OnDestroy {
  private readonly cdr = inject(ChangeDetectorRef);

  /** Código QR leído (texto del QR del cupón). */
  readonly code = output<string>();
  readonly close = output<void>();

  protected readonly error = signal<string | null>(null);
  private readonly viewport = viewChild.required<ElementRef<HTMLDivElement>>('viewport');
  private scanner: Html5Qrcode | null = null;

  async ngAfterViewInit(): Promise<void> {
    try {
      this.scanner = new Html5Qrcode(this.viewport().nativeElement.id);
      await this.scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decoded) => {
          this.code.emit(decoded);
        },
        undefined,
      );
    } catch {
      this.error.set('No pudimos acceder a la cámara. Escribe el código a mano.');
      this.cdr.markForCheck();
    }
  }

  async ngOnDestroy(): Promise<void> {
    try {
      await this.scanner?.stop();
      this.scanner?.clear();
    } catch {
      // La cámara ya estaba detenida.
    }
  }
}
