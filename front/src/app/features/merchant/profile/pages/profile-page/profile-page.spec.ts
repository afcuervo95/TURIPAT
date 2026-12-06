import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import {
  BusinessPlaceDto,
  CategoryDto,
  UpdateBusinessPlaceDto,
} from '../../models/place.model';
import { CATEGORIES_DEMO, PLACE_DEMO } from '../../services/place.demo';
import { PlaceApi } from '../../services/place.api';
import { ProfilePage } from './profile-page';

class PlaceApiStub {
  lastPatch: UpdateBusinessPlaceDto | null = null;

  get(): Observable<BusinessPlaceDto> {
    return of(PLACE_DEMO);
  }

  categories(): Observable<CategoryDto[]> {
    return of(CATEGORIES_DEMO);
  }

  update(patch: UpdateBusinessPlaceDto): Observable<BusinessPlaceDto> {
    this.lastPatch = patch;
    return of(PLACE_DEMO);
  }

  /** Los tests de error sobreescriben este método. */

  addPhoto(): Observable<BusinessPlaceDto> {
    return of(PLACE_DEMO);
  }

  removePhoto(): Observable<BusinessPlaceDto> {
    return of(PLACE_DEMO);
  }
}

describe('ProfilePage (M04 · «Mi negocio»)', () => {
  let fixture: ComponentFixture<ProfilePage>;
  let api: PlaceApiStub;

  beforeEach(async () => {
    api = new PlaceApiStub();
    await TestBed.configureTestingModule({
      imports: [ProfilePage],
      providers: [{ provide: PlaceApi, useValue: api }],
    }).compileComponents();

    fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
  });

  const host = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const input = (id: string): HTMLInputElement =>
    host().querySelector(`#${id}`) as HTMLInputElement;
  const type = (id: string, value: string): void => {
    input(id).value = value;
    input(id).dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const submit = (): void => {
    (host().querySelector('#profile-form') as HTMLFormElement).dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();
  };

  it('carga el perfil en los campos y en la vista previa (Mockup 23/24/36)', () => {
    expect(input('pf-name').value).toBe('Taller de cerámica La Ceiba');
    expect(input('pf-address').value).toBe('Calle 20 #7-45, Pereira');
    expect(input('pf-schedule').value).toBe('Lun a sáb · 9:00 a. m. a 6:00 p. m.');
    expect(input('pf-visit').value).toBe('40');
    expect(host().textContent).toContain('de 600 caracteres');
    // Vista previa «Así lo ve el turista».
    expect(host().textContent).toContain('Visita de 40 min');
    expect(host().querySelector('h2')?.textContent).toContain('Taller de cerámica La Ceiba');
  });

  it('marca las categorías del lugar y actualiza la vista previa al cambiarlas', () => {
    const chips = [...host().querySelectorAll('app-chip')];
    expect(chips.length).toBe(CATEGORIES_DEMO.length);
    expect(host().textContent).toContain('Artesanía');

    // Quita «Artesanía» (la primera categoría de la vista previa).
    (chips[0].querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(host().querySelector('app-badge')?.textContent).not.toContain('Artesanía');
  });

  it('cuenta los caracteres de la historia («N de 600 caracteres»)', () => {
    type('pf-story', 'Una historia corta');
    expect(host().textContent).toContain('18 de 600 caracteres');
  });

  it('«Guardar cambios» envía el PATCH con los campos del formulario', () => {
    type('pf-name', 'Taller La Ceiba');
    type('pf-visit', '45');
    submit();

    expect(api.lastPatch).not.toBeNull();
    expect(api.lastPatch?.name).toBe('Taller La Ceiba');
    expect(api.lastPatch?.averageVisitMinutes).toBe(45);
    expect(api.lastPatch?.culturalDescription).toContain('ceramistas');
    expect(api.lastPatch?.address).toEqual({ line: 'Calle 20 #7-45', city: 'Pereira' });
    expect(api.lastPatch?.location).toEqual({ latitude: 4.8133, longitude: -75.6961 });
    expect(host().textContent).toContain('Cambios guardados');
  });

  it('«Descartar» restaura los valores guardados', () => {
    type('pf-name', 'Otro nombre');
    const discard = [...host().querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Descartar'),
    );
    discard!.click();
    fixture.detectChanges();

    expect(input('pf-name').value).toBe('Taller de cerámica La Ceiba');
    expect(api.lastPatch).toBeNull();
  });

  it('avisa cuando el back rechaza el guardado (nunca dice «guardado» en falso)', () => {
    api.update = () => throwError(() => ({ error: { message: 'Indica al menos una categoría' } }));
    type('pf-name', 'Otro nombre');
    submit();

    expect(host().textContent).toContain('Indica al menos una categoría');
    expect(host().textContent).not.toContain('Cambios guardados');
  });

  it('avisa si hay campos inválidos en vez de fallar en silencio', () => {
    type('pf-visit', 'cuarenta');
    submit();

    expect(api.lastPatch).toBeNull();
    expect(host().textContent).toContain('Revisa los campos marcados');
  });

  it('deshabilita los campos hasta que el perfil carga (no se escribe en el vacío)', () => {
    api.get = () => new Observable<BusinessPlaceDto>(() => {});
    const loading = TestBed.createComponent(ProfilePage);
    loading.detectChanges();

    const name = (loading.nativeElement as HTMLElement).querySelector('#pf-name') as HTMLInputElement;
    expect(name.matches(':disabled')).toBe(true);
  });
});
