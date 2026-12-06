import { Service, signal } from '@angular/core';
import { IconName } from '@shared/ui/icon/icon';

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** `danger` para acciones destructivas (el botón se pinta de rojo). */
  tone?: 'brand' | 'danger';
  icon?: IconName;
}

export interface ConfirmRequest extends ConfirmOptions {
  resolve: (confirmed: boolean) => void;
}

/** Texto de la confirmación al cerrar sesión (comercio, administración y turista). */
export const LOGOUT_CONFIRMATION: ConfirmOptions = {
  title: '¿Cerrar sesión?',
  message: 'Vas a salir de tu cuenta. Podrás volver a entrar cuando quieras.',
  confirmLabel: 'Cerrar sesión',
  cancelLabel: 'Cancelar',
  icon: 'logout',
};

/**
 * Confirmaciones con modal. Cualquier pantalla pregunta con `await confirm.ask({...})` y obtiene `true` si
 * la persona confirma. El modal lo dibuja una sola vez la raíz de la app (`App`), así nadie repite el HTML.
 */
@Service()
export class ConfirmService {
  private readonly _request = signal<ConfirmRequest | null>(null);

  /** Pregunta en curso (o `null`); la lee el diálogo de la raíz. */
  readonly request = this._request.asReadonly();

  ask(options: ConfirmOptions): Promise<boolean> {
    // Si ya había una pregunta abierta, se descarta como «no».
    this.resolve(false);
    return new Promise<boolean>((resolve) => this._request.set({ ...options, resolve }));
  }

  /** Lo llama el diálogo al terminar (confirmar o cancelar). */
  resolve(confirmed: boolean): void {
    const current = this._request();
    this._request.set(null);
    current?.resolve(confirmed);
  }
}
