import { Component, computed, inject, signal } from '@angular/core';
import { ApiError } from '@core/models/api.model';
import { ConfirmService } from '@core/services/confirm';
import { Badge } from '@shared/ui/badge/badge';
import { Icon } from '@shared/ui/icon/icon';
import { Notice } from '@shared/ui/notice/notice';
import { Category, HeritageSite, Weekday } from '../../models/admin.model';
import { CategoriesApi } from '../../services/categories.api';
import { SitesApi, parseCoordinate } from '../../services/sites.api';

/** Campos de texto del formulario «Editar sitio». */
type SiteField =
  | 'name'
  | 'shortDescription'
  | 'description'
  | 'addressLine'
  | 'city'
  | 'opensAt'
  | 'closesAt'
  | 'lat'
  | 'lng';

const WEEKDAYS: readonly { day: Weekday; label: string; name: string }[] = [
  { day: 1, label: 'L', name: 'lunes' },
  { day: 2, label: 'M', name: 'martes' },
  { day: 3, label: 'X', name: 'miércoles' },
  { day: 4, label: 'J', name: 'jueves' },
  { day: 5, label: 'V', name: 'viernes' },
  { day: 6, label: 'S', name: 'sábado' },
  { day: 7, label: 'D', name: 'domingo' },
];

const NEW_SITE: HeritageSite = {
  id: null,
  name: '',
  shortDescription: '',
  description: '',
  addressLine: '',
  city: 'Pereira',
  categoryIds: [],
  visitMinutes: 30,
  openDays: [1, 2, 3, 4, 5, 6, 7],
  opensAt: '08:00',
  closesAt: '18:00',
  lat: '',
  lng: '',
  photos: [],
  published: false,
};

const messageOf = (error: unknown, fallback: string): string => {
  const { status, message } = (error ?? {}) as Partial<ApiError>;
  return status && status >= 400 && status < 500 && message ? message : fallback;
};

/** «Todos los días · 08:00 a 18:00», «L M X J V · 09:00 a 17:00» o «Cerrado». */
export const scheduleLabel = (site: Pick<HeritageSite, 'openDays' | 'opensAt' | 'closesAt'>) => {
  if (site.openDays.length === 0) return 'Cerrado';
  const days =
    site.openDays.length === 7
      ? 'Todos los días'
      : WEEKDAYS.filter((item) => site.openDays.includes(item.day))
          .map((item) => item.label)
          .join(' ');
  return `${days} · ${site.opensAt} a ${site.closesAt}`;
};

/**
 * A02 · Sitios patrimoniales (RF-26 · Mockups 44–46), conectada al back: alta, edición,
 * publicar/despublicar, eliminar y fotos. Los cambios del formulario se guardan con «Guardar».
 */
@Component({
  selector: 'app-sites-page',
  imports: [Icon, Badge, Notice],
  templateUrl: './sites-page.html',
})
export class SitesPage {
  private readonly api = inject(SitesApi);
  private readonly categoriesApi = inject(CategoriesApi);
  private readonly confirm = inject(ConfirmService);

  protected readonly weekdays = WEEKDAYS;
  protected readonly sites = signal<HeritageSite[]>([]);
  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly categories = signal<Category[]>([]);
  protected readonly error = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly uploading = signal(false);

  /** Texto del buscador (filtra la lista). */
  protected readonly search = signal('');

  /** Copia editable del sitio elegido (o de uno nuevo); `null` si no hay ninguno. */
  protected readonly draft = signal<HeritageSite | null>(null);

  /** Categorías que se pueden asignar a un sitio (activas y para sitios patrimoniales). */
  protected readonly siteCategories = computed(() =>
    this.categories().filter(
      (category) => category.active && category.appliesTo.includes('heritage'),
    ),
  );

  private readonly categoryNames = computed(
    () => new Map(this.categories().map((category) => [category.id, category.name])),
  );

  protected readonly filteredSites = computed(() => {
    const query = this.search().trim().toLowerCase();
    const list = this.sites();
    return query ? list.filter((site) => site.name.toLowerCase().includes(query)) : list;
  });

  /** Problemas del formulario, con las mismas reglas que valida el back. */
  protected readonly problems = computed(() => {
    const site = this.draft();
    if (!site) return [];
    const problems: string[] = [];
    if (!site.name.trim()) problems.push('Escribe el nombre.');
    if (!site.shortDescription.trim()) problems.push('Escribe la descripción corta.');
    if (site.shortDescription.length > 160)
      problems.push('La descripción corta admite 160 caracteres.');
    if (!site.addressLine.trim() || !site.city.trim())
      problems.push('Escribe la dirección y la ciudad.');
    if (site.categoryIds.length === 0) problems.push('Elige al menos una categoría.');
    const lat = parseCoordinate(site.lat);
    const lng = parseCoordinate(site.lng);
    if (Number.isNaN(lat) || lat < -90 || lat > 90) problems.push('La latitud no es válida.');
    if (Number.isNaN(lng) || lng < -180 || lng > 180) problems.push('La longitud no es válida.');
    if (site.openDays.length > 0 && !(site.opensAt < site.closesAt)) {
      problems.push('La hora de apertura debe ser antes del cierre.');
    }
    if (!Number.isInteger(site.visitMinutes) || site.visitMinutes < 0 || site.visitMinutes > 600) {
      problems.push('El tiempo de visita va de 0 a 600 minutos.');
    }
    return problems;
  });

  constructor() {
    this.load();
    this.categoriesApi.list().subscribe({
      next: (list) => this.categories.set(list),
      error: () => this.error.set('No pudimos cargar las categorías.'),
    });
  }

  protected load(): void {
    this.status.set('loading');
    this.api.list().subscribe({
      next: (list) => {
        this.sites.set(list);
        this.status.set('ready');
        if (!this.draft() && list[0]) this.selectSite(list[0]);
      },
      error: () => this.status.set('error'),
    });
  }

  protected categoriesOf(site: HeritageSite): string {
    const names = this.categoryNames();
    return site.categoryIds
      .map((id) => names.get(id) ?? '')
      .filter(Boolean)
      .join(' · ');
  }

  protected schedule(site: HeritageSite): string {
    return scheduleLabel(site);
  }

  protected selectSite(site: HeritageSite): void {
    this.draft.set(site);
    this.error.set(null);
    this.notice.set(null);
  }

  protected newSite(): void {
    this.selectSite(NEW_SITE);
  }

  protected updateField(field: SiteField, value: string): void {
    this.draft.update((site) => (site ? { ...site, [field]: value } : site));
  }

  protected updateVisitMinutes(value: string): void {
    this.draft.update((site) =>
      site ? { ...site, visitMinutes: Math.round(Number(value)) || 0 } : site,
    );
  }

  protected toggleCategory(id: string): void {
    this.draft.update((site) =>
      site
        ? {
            ...site,
            categoryIds: site.categoryIds.includes(id)
              ? site.categoryIds.filter((item) => item !== id)
              : [...site.categoryIds, id],
          }
        : site,
    );
  }

  protected toggleDay(day: Weekday): void {
    this.draft.update((site) =>
      site
        ? {
            ...site,
            openDays: site.openDays.includes(day)
              ? site.openDays.filter((item) => item !== day)
              : [...site.openDays, day],
          }
        : site,
    );
  }

  /** «Guardar cambios» (o «Crear sitio» si es nuevo; nace en borrador). */
  protected save(): void {
    const site = this.draft();
    if (!site || this.problems().length > 0 || this.saving()) return;
    this.saving.set(true);
    this.error.set(null);
    const request = site.id ? this.api.update(site.id, site) : this.api.create(site);
    request.subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.upsert(saved);
        this.notice.set(
          site.id
            ? `Guardamos «${saved.name}».`
            : `Creamos «${saved.name}» en borrador. Publícalo cuando esté listo.`,
        );
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.error.set(messageOf(error, 'No pudimos guardar el sitio. Inténtalo de nuevo.'));
      },
    });
  }

  /** Publica o despublica según el estado guardado en el back. */
  protected togglePublished(): void {
    const site = this.draft();
    if (!site?.id) return;
    const request = site.published ? this.api.unpublish(site.id) : this.api.publish(site.id);
    request.subscribe({
      next: (saved) => {
        // Solo cambia el estado: no se pisan cambios del formulario aún sin guardar.
        this.upsert({ ...site, published: saved.published }, false);
        this.notice.set(
          saved.published ? 'Sitio publicado: ya sale en las rutas.' : 'Sitio despublicado.',
        );
      },
      error: (error: unknown) =>
        this.error.set(messageOf(error, 'No pudimos cambiar la publicación.')),
    });
  }

  protected async remove(): Promise<void> {
    const site = this.draft();
    if (!site?.id) return;
    const confirmed = await this.confirm.ask({
      title: `¿Eliminar «${site.name}»?`,
      message:
        'Sale de la lista, de las rutas y de las búsquedas. Si solo quieres ocultarlo por un tiempo, despublícalo.',
      confirmLabel: 'Eliminar',
      cancelLabel: 'Cancelar',
      tone: 'danger',
      icon: 'trash',
    });
    if (!confirmed) return;
    const id = site.id;
    this.api.remove(id).subscribe({
      next: () => {
        this.sites.update((list) => list.filter((item) => item.id !== id));
        this.draft.set(this.sites()[0] ?? null);
        this.notice.set(`Eliminamos «${site.name}».`);
      },
      error: (error: unknown) => this.error.set(messageOf(error, 'No pudimos eliminar el sitio.')),
    });
  }

  protected uploadPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    const site = this.draft();
    input.value = '';
    if (!file || !site?.id) return;
    this.uploading.set(true);
    this.error.set(null);
    this.api.uploadPhoto(site.id, file).subscribe({
      next: (saved) => {
        this.uploading.set(false);
        this.upsert({ ...site, photos: saved.photos }, false);
      },
      error: (error: unknown) => {
        this.uploading.set(false);
        this.error.set(messageOf(error, 'No pudimos subir la foto.'));
      },
    });
  }

  protected removePhoto(url: string): void {
    const site = this.draft();
    if (!site?.id) return;
    this.api.removePhoto(site.id, url).subscribe({
      next: (saved) => this.upsert({ ...site, photos: saved.photos }, false),
      error: (error: unknown) => this.error.set(messageOf(error, 'No pudimos borrar la foto.')),
    });
  }

  /**
   * Pone el sitio guardado en la lista y en el formulario. Con `replaceDraft = false` solo toca
   * fotos y estado, y conserva lo que el admin esté escribiendo.
   */
  private upsert(saved: HeritageSite, replaceDraft = true): void {
    this.sites.update((list) =>
      list.some((item) => item.id === saved.id)
        ? list.map((item) =>
            item.id === saved.id
              ? {
                  ...item,
                  ...(replaceDraft ? saved : { photos: saved.photos, published: saved.published }),
                }
              : item,
          )
        : [...list, saved],
    );
    this.draft.update((current) =>
      replaceDraft || !current
        ? saved
        : { ...current, photos: saved.photos, published: saved.published },
    );
  }
}
