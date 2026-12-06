import { Component, computed, input } from '@angular/core';

/** Aviso en línea: `error` (rojo, se anuncia de inmediato) o `info` (neutro, se anuncia con calma). */
@Component({
  selector: 'app-notice',
  templateUrl: './notice.html',
})
export class Notice {
  readonly kind = input<'error' | 'info'>('info');

  protected readonly role = computed(() => (this.kind() === 'error' ? 'alert' : 'status'));
  protected readonly tone = computed(() =>
    this.kind() === 'error' ? 'bg-danger-soft text-danger' : 'bg-canvas text-ink-soft',
  );
}
