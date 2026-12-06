import { Component, computed, input } from '@angular/core';

export type BadgeTone = 'brand' | 'sea' | 'neutral' | 'danger';

/** Insignia redondeada de estado (Mockup 01 · componente «badge»). */
@Component({
  selector: 'app-badge',
  templateUrl: './badge.html',
  host: {
    class: 'inline-flex',
  },
})
export class Badge {
  /** Tono de color: el estado nunca va solo, siempre con texto. */
  readonly tone = input<BadgeTone>('sea');

  protected readonly classes = computed(() => {
    switch (this.tone()) {
      case 'brand':
        return 'bg-brand-soft text-brand-deep';
      case 'sea':
        return 'bg-sea-soft text-sea';
      case 'neutral':
        return 'border border-line bg-canvas text-ink-soft';
      case 'danger':
        return 'bg-danger-soft text-danger';
    }
  });
}
