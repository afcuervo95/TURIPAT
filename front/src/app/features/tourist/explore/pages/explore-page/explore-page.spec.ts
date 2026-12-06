import { computed, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MOCK_DELAY_MS } from '@core/mocks/mock-auth.api';
import { MockPlacesApi } from '@core/mocks/mock-places.api';
import { GeoPoint, LocationPermission, LocationStatus } from '@core/models/geo.model';
import { GeolocationService } from '@core/services/geolocation';
import { PlacesApi } from '@core/services/places.api';
import { throwError } from 'rxjs';
import { ExplorePage } from './explore-page';

/** GeolocationService falso: controlamos permiso, estado y posición desde el test. */
class FakeGeolocation {
  readonly status = signal<LocationStatus>('idle');
  readonly position = signal<GeoPoint | null>(null);
  readonly isLocating = computed(() => this.status() === 'locating');
  permissionState: LocationPermission = 'prompt';
  readonly locate = vi.fn(async () => {
    this.position.set({ latitude: 4.8155, longitude: -75.694 }); // junto al Museo Lucy Tejada
    this.status.set('ready');
    return this.position();
  });
  permission = async () => this.permissionState;
}

/** Deja correr la espera simulada del mock (`timer`) y los efectos pendientes del componente. */
async function settle(fixture: ComponentFixture<ExplorePage>): Promise<void> {
  await fixture.whenStable();
  await new Promise((resolve) => setTimeout(resolve));
  await fixture.whenStable();
}

describe('ExplorePage', () => {
  let geolocation: FakeGeolocation;

  beforeEach(() => {
    localStorage.clear();
    geolocation = new FakeGeolocation();
    HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    });
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    });
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: GeolocationService, useValue: geolocation },
        { provide: PlacesApi, useClass: MockPlacesApi },
        { provide: MOCK_DELAY_MS, useValue: 0 },
      ],
    });
  });

  async function setup() {
    const fixture = TestBed.createComponent(ExplorePage);
    await settle(fixture);
    await settle(fixture); // ngOnInit es asíncrono (consulta el permiso)
    const element = fixture.nativeElement as HTMLElement;
    const dialog = () => element.querySelector('dialog') as HTMLDialogElement;
    return { fixture, element, dialog };
  }

  it('muestra el título, las acciones y los lugares', async () => {
    const { element } = await setup();
    expect(element.querySelector('h1')?.textContent).toContain('Descubre Pereira a tu ritmo');
    expect(element.querySelector('a[href="/plan"]')?.textContent).toContain('Armar mi ruta');
    expect(element.querySelectorAll('app-place-card')).toHaveLength(5);
  });

  it('sin ubicación pide los lugares sin `near` y no muestra distancias', async () => {
    const list = vi.spyOn(TestBed.inject(PlacesApi), 'list');
    const { element } = await setup();

    expect(list).toHaveBeenCalledWith({ near: undefined, limit: 5 });
    expect(element.textContent).toContain('Lugares para visitar');
    expect(element.textContent).toContain('Sitio patrimonial');
    expect(element.textContent).not.toMatch(/\d+ m/);
  });

  it('si el back falla, avisa y «Reintentar» vuelve a pedir los lugares', async () => {
    const api = TestBed.inject(PlacesApi);
    const original = api.list.bind(api);
    const list = vi.spyOn(api, 'list').mockReturnValueOnce(throwError(() => new Error('503')));
    const { fixture, element } = await setup();

    expect(element.textContent).toContain('No pudimos cargar los lugares');
    expect(element.querySelectorAll('app-place-card')).toHaveLength(0);

    list.mockImplementation(original);
    const retry = [...element.querySelectorAll('button')].find(
      (button) => button.textContent?.trim() === 'Reintentar',
    );
    retry?.click();
    await settle(fixture);

    expect(element.querySelectorAll('app-place-card')).toHaveLength(5);
  });

  it('abre el aviso de ubicación la primera vez', async () => {
    const { dialog } = await setup();
    expect(dialog().open).toBe(true);
  });

  it('«Permitir» cierra el aviso y ordena por cercanía', async () => {
    const list = vi.spyOn(TestBed.inject(PlacesApi), 'list');
    const { fixture, element, dialog } = await setup();

    (dialog().querySelector('button') as HTMLButtonElement).click();
    await settle(fixture);

    expect(dialog().open).toBe(false);
    expect(geolocation.locate).toHaveBeenCalled();
    expect(list).toHaveBeenLastCalledWith({
      near: { latitude: 4.8155, longitude: -75.694 },
      limit: 5,
    });
    expect(element.textContent).toContain('Cerca de ti');
    expect(element.querySelector('app-place-card')?.textContent).toContain('Museo Lucy Tejada');
  });

  it('«Ahora no» se recuerda y no vuelve a abrir el aviso', async () => {
    const first = await setup();
    (first.dialog().querySelectorAll('button')[1] as HTMLButtonElement).click();
    await settle(first.fixture);
    expect(first.dialog().open).toBe(false);
    expect(first.element.textContent).toContain('Activa la ubicación');

    const second = await setup();
    expect(second.dialog().open).toBe(false);
  });

  it('cerrar con Escape cuenta como «Ahora no»', async () => {
    const { fixture, dialog } = await setup();
    dialog().close();
    await settle(fixture);
    expect(localStorage.getItem('turipat.locationDismissed')).toBe('true');
  });

  it('si ya dio permiso antes, no pregunta y busca en segundo plano', async () => {
    geolocation.permissionState = 'granted';
    const { dialog } = await setup();
    expect(dialog().open).toBe(false);
    expect(geolocation.locate).toHaveBeenCalled();
  });

  it('si el permiso está bloqueado, explica cómo activarlo', async () => {
    geolocation.permissionState = 'denied';
    const { element, dialog } = await setup();
    expect(dialog().open).toBe(false);
    expect(element.textContent).toContain('bloqueada');
  });
});
