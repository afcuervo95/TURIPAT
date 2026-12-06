import { ChangeDetectorRef, Component, computed, inject, signal } from '@angular/core';
import {
  FormField,
  FormRoot,
  form,
  maxLength,
  pattern,
  required,
  validate,
} from '@angular/forms/signals';
import { fieldError } from '@shared/utils/field-error';
import { ActionButton } from '@shared/ui/action-button/action-button';
import { Badge } from '@shared/ui/badge/badge';
import { Button } from '@shared/ui/button/button';
import { Chip } from '@shared/ui/chip/chip';
import { Icon } from '@shared/ui/icon/icon';
import { Illustration } from '@shared/ui/illustration/illustration';
import { LabeledField } from '@shared/ui/labeled-field/labeled-field';
import { Notice } from '@shared/ui/notice/notice';
import { TextInput } from '@shared/ui/text-input/text-input';
import {
  BusinessPlaceDto,
  CategoryDto,
  PlacePhoto,
  ProfileModel,
  UpdateBusinessPlaceDto,
  formatAddress,
  formatLatLng,
  formatSchedule,
  parseAddress,
  parseLatLng,
  parseSchedule,
} from '../../models/place.model';
import { demoPhotoKind, isDemoPhoto } from '../../services/place.demo';
import { PlaceApi } from '../../services/place.api';

const VISIT_PATTERN = /^\d{1,3}$/;
const LAT_LNG_PATTERN = /^-?\d{1,2}([,.]\d+)?$/;

/** M04 · «Mi negocio» — perfil, categorías y tiempo de visita (RF-17 · Mockups 23/24/36). */
@Component({
  selector: 'app-profile-page',
  imports: [
    FormRoot,
    FormField,
    ActionButton,
    Badge,
    Button,
    Chip,
    Icon,
    Illustration,
    LabeledField,
    Notice,
    TextInput,
  ],
  templateUrl: './profile-page.html',
})
export class ProfilePage {
  private readonly api = inject(PlaceApi);
  private readonly cdr = inject(ChangeDetectorRef);

  protected readonly model = signal<ProfileModel>({
    name: '',
    address: '',
    schedule: '',
    visitMinutes: '',
    story: '',
    latitude: '',
    longitude: '',
  });

  protected readonly categories = signal<CategoryDto[]>([]);
  protected readonly selectedIds = signal<string[]>([]);
  protected readonly photos = signal<PlacePhoto[]>([]);
  protected readonly notice = signal<{ kind: 'error' | 'info'; text: string } | null>(null);
  protected readonly busy = signal(false);
  /** Los campos se habilitan cuando el perfil terminó de cargar: evita escribir en el vacío. */
  protected readonly loaded = signal(false);

  private place: BusinessPlaceDto | null = null;

  /**
   * «Guardar cambios» corre solo si el formulario es válido (patrón del registro M01).
   * El layout (menú lateral, riel de tableta, barra de pestañas) lo pone `merchant-layout`.
   */
  protected readonly form = form(
    this.model,
    (path) => {
    required(path.name, { message: 'Escribe el nombre de tu negocio' });
    maxLength(path.name, 160, { message: 'El nombre no puede superar 160 caracteres' });
    required(path.address, { message: 'Escribe la dirección de tu negocio' });
    maxLength(path.address, 300, { message: 'La dirección no puede superar 300 caracteres' });
    required(path.schedule, { message: 'Escribe el horario' });
    validate(path.schedule, ({ value }) =>
      parseSchedule(value())
        ? undefined
        : { kind: 'schedule', message: 'Usa el formato: Lun a sáb · 9:00 a. m. a 6:00 p. m.' },
    );
    required(path.visitMinutes, { message: 'Escribe el tiempo de visita promedio' });
    pattern(path.visitMinutes, VISIT_PATTERN, {
      message: 'El tiempo de visita son minutos, por ejemplo 40',
    });
    maxLength(path.story, 600, { message: 'La historia no puede superar 600 caracteres' });
    pattern(path.latitude, LAT_LNG_PATTERN, { message: 'Usa un número como 4,8133' });
    pattern(path.longitude, LAT_LNG_PATTERN, { message: 'Usa un número como -75,6961' });
    },
    { submission: { action: async () => this.save(), onInvalid: () => this.onInvalid() } },
  );

  protected readonly nameError = computed(() => fieldError(this.form.name()));
  protected readonly addressError = computed(() => fieldError(this.form.address()));
  protected readonly scheduleError = computed(() => fieldError(this.form.schedule()));
  protected readonly visitError = computed(() => fieldError(this.form.visitMinutes()));
  protected readonly storyError = computed(() => fieldError(this.form.story()));
  protected readonly latitudeError = computed(() => fieldError(this.form.latitude()));
  protected readonly longitudeError = computed(() => fieldError(this.form.longitude()));

  /** Contador del mockup: «148 de 600 caracteres». */
  protected readonly storyCount = computed(() => this.model().story.length);

  // Vista previa «Así lo ve el turista» (Mockup 23/24/36).
  protected readonly previewStory = computed(() => {
    const story = this.model().story;
    if (story.length <= 105) return story;
    return `${story.slice(0, 105).trimEnd().replace(/[.,;:]+$/, '')}…`;
  });
  protected readonly previewCategory = computed(() => {
    const [first] = this.selectedIds();
    return this.categories().find((category) => category.id === first)?.name ?? '';
  });

  constructor() {
    this.api.get().subscribe((place) => {
      this.applyPlace(place);
      this.loaded.set(true);
      this.cdr.markForCheck();
    });
    this.api.categories().subscribe((categories) => {
      this.categories.set(categories);
      this.cdr.markForCheck();
    });
  }

  /** Categorías seleccionables del catálogo de la plataforma (chips). */
  protected toggleCategory(id: string): void {
    this.selectedIds.update((ids) =>
      ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id],
    );
  }

  protected isSelected(id: string): boolean {
    return this.selectedIds().includes(id);
  }

  /** «Ubicar en el mapa»: lee la ubicación del dispositivo y la escribe en los campos. */
  protected locate(): void {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      this.notice.set({ kind: 'info', text: 'No pudimos leer tu ubicación. Escríbela a mano.' });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        this.model.update((model) => ({
          ...model,
          latitude: formatLatLng(position.coords.latitude),
          longitude: formatLatLng(position.coords.longitude),
        }));
        this.cdr.markForCheck();
      },
      () => {
        this.notice.set({ kind: 'info', text: 'No pudimos leer tu ubicación. Escríbela a mano.' });
        this.cdr.markForCheck();
      },
    );
  }

  /** «Agregar» fotografía: la sube al back y refresca la galería con la respuesta. */
  protected onPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.api.addPhoto(file).subscribe((place) => {
      this.photos.set([...place.photos]);
      this.cdr.markForCheck();
    });
  }

  protected removePhoto(url: string): void {
    this.api.removePhoto(url).subscribe((place) => {
      this.photos.set([...place.photos]);
      this.cdr.markForCheck();
    });
  }

  protected isDemoPhoto = isDemoPhoto;
  protected demoPhotoKind = demoPhotoKind;

  /** «Descartar»: vuelve a los valores guardados. */
  protected discard(): void {
    if (this.place) this.applyPlace(this.place);
    this.notice.set(null);
  }

  /** «Guardar cambios» (solo corre si el formulario es válido). */
  protected save(): void {
    if (this.busy()) return; // evita el doble envío
    const model = this.model();
    const patch: UpdateBusinessPlaceDto = {
      name: model.name.trim(),
      address: parseAddress(model.address, this.place?.address.city),
      culturalDescription: model.story.trim(),
      location: {
        latitude: parseLatLng(model.latitude) ?? this.place?.location.latitude ?? 0,
        longitude: parseLatLng(model.longitude) ?? this.place?.location.longitude ?? 0,
      },
      categoryIds: this.selectedIds(),
      averageVisitMinutes: Number(model.visitMinutes),
    };
    const openingHours = parseSchedule(model.schedule);
    if (openingHours) patch.openingHours = openingHours;

    this.busy.set(true);
    this.api.update(patch).subscribe({
      next: (place) => {
        this.place = place;
        this.busy.set(false);
        this.notice.set({ kind: 'info', text: 'Cambios guardados. El turista ya los ve.' });
        this.cdr.markForCheck();
      },
      error: (failure: unknown) => {
        // El back responde { success: false, error: { message } }; sin red, mensaje genérico.
        const response = (failure as { error?: { message?: string } })?.error;
        this.busy.set(false);
        this.notice.set({
          kind: 'error',
          text: response?.message ?? 'No pudimos guardar los cambios. Revisa tu conexión e inténtalo de nuevo.',
        });
        this.cdr.markForCheck();
      },
    });
  }

  /** Envío con campos inválidos: se avisa en vez de fallar en silencio. */
  private onInvalid(): void {
    this.notice.set({ kind: 'error', text: 'Revisa los campos marcados para guardar los cambios.' });
    this.cdr.markForCheck();
  }

  private applyPlace(place: BusinessPlaceDto): void {
    this.place = place;
    this.model.set({
      name: place.name,
      address: formatAddress(place.address),
      schedule: formatSchedule(place.openingHours),
      visitMinutes: String(place.averageVisitMinutes),
      story: place.culturalDescription ?? '',
      latitude: formatLatLng(place.location.latitude),
      longitude: formatLatLng(place.location.longitude),
    });
    this.selectedIds.set([...place.categoryIds]);
    this.photos.set([...place.photos]);
  }
}
