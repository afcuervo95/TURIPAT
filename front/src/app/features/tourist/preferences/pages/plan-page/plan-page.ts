import { Component, computed, inject, signal } from '@angular/core';
import { FormField, FormRoot, form, required } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { RouteOption } from '@core/models/itinerary.model';
import { ActionBar } from '@shared/ui/action-bar/action-bar';
import { ActionButton } from '@shared/ui/action-button/action-button';
import { Button } from '@shared/ui/button/button';
import { LabeledField } from '@shared/ui/labeled-field/labeled-field';
import { Notice } from '@shared/ui/notice/notice';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { TextInput } from '@shared/ui/text-input/text-input';
import { fieldError } from '@shared/utils/field-error';
import { formatDuration, formatTime12h, minutesBetween } from '@shared/utils/time';
import { RouteOptionCard } from '../../components/route-option-card/route-option-card';
import { PlanStore } from '../../services/plan.store';
import { DEFAULT_WINDOW, windowError } from '../../utils/time-window';

interface PlanModel {
  startTime: string;
  endTime: string;
}

/**
 * «Armar mi ruta» (T03 Tu plan → T13 Calculando → T04 Rutas sugeridas; RF-05/06).
 *
 * El turista elige la ventana horaria (máx. 12 h) y al menos un interés; el back propone dos
 * rutas (cercana y menos concurrida) y la elegida se guarda y se abre en el mapa. Sin login.
 */
@Component({
  selector: 'app-plan-page',
  imports: [
    FormField,
    FormRoot,
    ActionBar,
    ActionButton,
    Button,
    LabeledField,
    Notice,
    PageHeader,
    TextInput,
    RouteOptionCard,
  ],
  templateUrl: './plan-page.html',
  host: { class: 'flex min-h-0 flex-1 flex-col' },
})
export class PlanPage {
  protected readonly store = inject(PlanStore);
  private readonly router = inject(Router);

  private readonly model = signal<PlanModel>({ ...DEFAULT_WINDOW });
  protected readonly interests = signal<ReadonlySet<string>>(new Set());
  /** Opción marcada en T04; «Elegir la opción X» guarda esa. */
  protected readonly selectedKey = signal<RouteOption['key']>('A');
  /** Los errores de ventana e intereses se muestran solo después del primer intento. */
  private readonly attempted = signal(false);

  protected readonly form = form(
    this.model,
    (path) => {
      required(path.startTime, { message: 'Elige la hora de inicio' });
      required(path.endTime, { message: 'Elige la hora de fin' });
    },
    { submission: { action: async () => this.generate() } },
  );

  protected readonly startError = computed(() => fieldError(this.form.startTime()));
  protected readonly endError = computed(
    () =>
      fieldError(this.form.endTime()) ??
      (this.attempted() ? windowError(this.model().startTime, this.model().endTime) : null),
  );
  protected readonly interestsError = computed(() =>
    this.attempted() && this.interests().size === 0 ? 'Elige al menos un interés.' : null,
  );

  protected readonly optionsHeading = computed(() => {
    const count = this.store.options().length;
    return count === 1 ? '1 ruta para ti' : `${count} rutas para ti`;
  });

  /** «10:00 a. m.–4:00 p. m. · Gastronomía, Artesanía». */
  protected readonly optionsSummary = computed(() => {
    const { startTime, endTime } = this.model();
    const names = this.store
      .categories()
      .filter((category) => this.interests().has(category.id))
      .map((category) => category.name);
    return [`${formatTime12h(startTime)}–${formatTime12h(endTime)}`, names.join(', ')]
      .filter(Boolean)
      .join(' · ');
  });

  protected readonly fitNote = computed(() => {
    const { startTime, endTime } = this.model();
    const hours = formatDuration(minutesBetween(startTime, endTime) ?? 0);
    return this.store.options().length === 1
      ? `Cabe en tu horario de ${hours}.`
      : `Las dos caben en tu horario de ${hours}.`;
  });

  constructor() {
    this.store.edit();
    this.store.loadCategories();
  }

  protected toggle(categoryId: string): void {
    this.interests.update((current) => {
      const next = new Set(current);
      if (next.has(categoryId)) {
        next.delete(categoryId);
      } else {
        next.add(categoryId);
      }
      return next;
    });
  }

  protected choose(key: RouteOption['key']): void {
    this.store.choose(key).subscribe({
      next: (id) => void this.router.navigate(['/route'], { queryParams: { id } }),
      error: () => undefined,
    });
  }

  private generate(): void {
    this.attempted.set(true);
    const { startTime, endTime } = this.model();
    if (windowError(startTime, endTime) || this.interests().size === 0) return;
    this.store.generate({ startTime, endTime, interests: [...this.interests()] });
  }
}
