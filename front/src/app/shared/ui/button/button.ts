import { Directive, computed, input } from '@angular/core';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'success';
export type ButtonSize = 'md' | 'sm';

const BASE =
  'inline-flex items-center justify-center gap-2 rounded-btn px-5 text-sm font-semibold transition ' +
  'disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50';

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'gradient-action font-bold text-white hover:brightness-95 active:brightness-90',
  secondary: 'border border-brand bg-surface text-brand-deep hover:bg-brand-soft',
  ghost: 'text-brand-deep hover:bg-brand-soft',
  // «Marcar como redimido» (Mockup 29/30/39): confirmación verde del sistema.
  success: 'bg-success font-bold text-white hover:brightness-95 active:brightness-90',
};

// Ambos tamaños cumplen el mínimo táctil de 44 px (RNF-05).
const SIZES: Record<ButtonSize, string> = {
  md: 'h-12',
  sm: 'h-11',
};

/**
 * Estilo de botón del sistema de diseño. Se aplica sobre un `<button>` o un `<a>`
 * para conservar la semántica nativa (teclado, foco, lectores de pantalla).
 *
 * @example
 * <button appButton type="button">Generar rutas</button>
 * <a appButton variant="secondary" routerLink="/">Cancelar</a>
 * <button appButton [block]="false" size="sm">Reintentar</button>
 */
@Directive({
  selector: 'button[appButton], a[appButton]',
  host: { '[class]': 'classes()' },
})
export class Button {
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ButtonSize>('md');
  /** Ocupa todo el ancho disponible (por defecto en móvil). */
  readonly block = input(true);

  protected readonly classes = computed(
    () =>
      `${BASE} ${VARIANTS[this.variant()]} ${SIZES[this.size()]} ${this.block() ? 'w-full' : ''}`,
  );
}
