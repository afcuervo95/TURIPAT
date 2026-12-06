import { Component, computed, inject, signal } from '@angular/core';
import { ApiError } from '@core/models/api.model';
import { Badge } from '@shared/ui/badge/badge';
import { Icon } from '@shared/ui/icon/icon';
import { Illustration } from '@shared/ui/illustration/illustration';
import { Notice } from '@shared/ui/notice/notice';
import {
  CATEGORY_ICONS,
  Category,
  CategoryIcon,
  CategoryInput,
  PlaceKind,
} from '../../models/admin.model';
import { CategoriesApi } from '../../services/categories.api';

const EMPTY_FORM: CategoryInput = {
  name: '',
  description: '',
  icon: 'star',
  active: true,
  appliesTo: ['heritage', 'business'],
};

const messageOf = (error: unknown, fallback: string): string => {
  const { status, message } = (error ?? {}) as Partial<ApiError>;
  return status && status >= 400 && status < 500 && message ? message : fallback;
};

/**
 * A01 · Catálogo de categorías (RF-26 · Mockups 41–43), conectado al back: lista con cuántos
 * lugares usan cada una, crear, editar y activar/desactivar. Desactivar no borra nada.
 */
@Component({
  selector: 'app-categories-page',
  imports: [Icon, Badge, Illustration, Notice],
  templateUrl: './categories-page.html',
})
export class CategoriesPage {
  private readonly api = inject(CategoriesApi);

  protected readonly categories = signal<Category[]>([]);
  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly saving = signal(false);

  /** Íconos que ofrece el selector del formulario. */
  protected readonly icons = CATEGORY_ICONS;
  protected readonly kinds: readonly PlaceKind[] = ['heritage', 'business'];

  /** Categoría en edición (`null` = «Nueva categoría»). */
  protected readonly editingId = signal<string | null>(null);
  protected readonly formName = signal(EMPTY_FORM.name);
  protected readonly formDescription = signal(EMPTY_FORM.description);
  protected readonly formIcon = signal<CategoryIcon>(EMPTY_FORM.icon);
  protected readonly formActive = signal(EMPTY_FORM.active);
  protected readonly formAppliesTo = signal<readonly PlaceKind[]>(EMPTY_FORM.appliesTo);

  protected readonly formError = computed(() => {
    if (!this.formName().trim()) return 'Escribe el nombre de la categoría.';
    if (this.formAppliesTo().length === 0) return 'Elige si aplica a sitios, a negocios o a ambos.';
    return null;
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.status.set('loading');
    this.api.list().subscribe({
      next: (list) => {
        this.categories.set(list);
        this.status.set('ready');
      },
      error: () => this.status.set('error'),
    });
  }

  /** «Editar»: carga la categoría en el formulario. */
  protected edit(category: Category): void {
    this.editingId.set(category.id);
    this.formName.set(category.name);
    this.formDescription.set(category.description);
    this.formIcon.set(category.icon);
    this.formActive.set(category.active);
    this.formAppliesTo.set(category.appliesTo);
    this.error.set(null);
    this.notice.set(null);
  }

  protected cancelEdit(): void {
    this.editingId.set(null);
    this.resetForm();
  }

  protected toggleAppliesTo(kind: PlaceKind): void {
    this.formAppliesTo.update((list) =>
      list.includes(kind) ? list.filter((item) => item !== kind) : [...list, kind],
    );
  }

  /** Activa/desactiva: se ve al instante y, si el back falla, vuelve como estaba. */
  protected toggleActive(category: Category): void {
    const next = !category.active;
    this.patchLocal(category.id, { active: next });
    this.api.update(category.id, { active: next }).subscribe({
      error: (error: unknown) => {
        this.patchLocal(category.id, { active: category.active });
        this.error.set(messageOf(error, 'No pudimos cambiar el estado de la categoría.'));
      },
    });
  }

  /** «Crear categoría» o «Guardar cambios». */
  protected submit(): void {
    if (this.formError() || this.saving()) return;
    const input: CategoryInput = {
      name: this.formName(),
      description: this.formDescription(),
      icon: this.formIcon(),
      active: this.formActive(),
      appliesTo: this.formAppliesTo(),
    };
    const id = this.editingId();
    this.saving.set(true);
    this.error.set(null);
    this.notice.set(null);
    const request = id ? this.api.update(id, input) : this.api.create(input);
    request.subscribe({
      next: (saved) => {
        this.saving.set(false);
        if (id) {
          // El PATCH no trae `placesCount`: se conserva el conteo de la lista.
          this.categories.update((list) =>
            list.map((item) => (item.id === id ? { ...saved, places: item.places } : item)),
          );
          this.notice.set(`Guardamos «${saved.name}».`);
        } else {
          this.categories.update((list) => [...list, saved]);
          this.notice.set(`Creamos «${saved.name}».`);
        }
        this.editingId.set(null);
        this.resetForm();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.error.set(
          (error as Partial<ApiError> | null)?.status === 409
            ? 'Ya existe una categoría con ese nombre.'
            : messageOf(error, 'No pudimos guardar la categoría. Inténtalo de nuevo.'),
        );
      },
    });
  }

  private patchLocal(id: string, patch: Partial<Category>): void {
    this.categories.update((list) =>
      list.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }

  private resetForm(): void {
    this.formName.set(EMPTY_FORM.name);
    this.formDescription.set(EMPTY_FORM.description);
    this.formIcon.set(EMPTY_FORM.icon);
    this.formActive.set(EMPTY_FORM.active);
    this.formAppliesTo.set(EMPTY_FORM.appliesTo);
  }
}
