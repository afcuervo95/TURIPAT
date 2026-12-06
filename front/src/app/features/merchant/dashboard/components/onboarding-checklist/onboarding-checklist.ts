import { Component, computed, input } from '@angular/core';
import { Icon } from '@shared/ui/icon/icon';
import { Onboarding } from '../../models/dashboard.model';

/** «Primeros pasos» del Resumen (M03): barra de avance y la lista de pasos hechos y pendientes. */
@Component({
  selector: 'app-onboarding-checklist',
  imports: [Icon],
  templateUrl: './onboarding-checklist.html',
  host: {
    class: 'flex flex-col gap-0.5 rounded-card border border-line bg-surface p-4 md:p-5',
  },
})
export class OnboardingChecklist {
  readonly onboarding = input.required<Onboarding>();

  /** Avance de 0 a 100. */
  protected readonly percent = computed(() => {
    const { completed, total } = this.onboarding();
    return total === 0 ? 0 : Math.round((completed / total) * 100);
  });
}
