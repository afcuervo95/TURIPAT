import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { throwError } from 'rxjs';
import { MockCatalogApi } from '@core/mocks/mock-catalog.api';
import { MOCK_DELAY_MS } from '@core/mocks/mock-auth.api';
import { MockItineraryApi } from '@core/mocks/mock-itinerary.api';
import { ApiError } from '@core/models/api.model';
import { ACTIVE_ITINERARY_KEY } from '@core/services/active-itinerary';
import { CatalogApi } from '@core/services/catalog.api';
import { ItineraryApi } from '@core/services/itinerary.api';
import { PlanPage } from './plan-page';

const settle = async (fixture: ComponentFixture<PlanPage>) => {
  for (let i = 0; i < 3; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await fixture.whenStable();
    fixture.detectChanges();
  }
};

const setup = async () => {
  TestBed.configureTestingModule({
    imports: [PlanPage],
    providers: [
      provideRouter([]),
      { provide: MOCK_DELAY_MS, useValue: 0 },
      { provide: ItineraryApi, useClass: MockItineraryApi },
      { provide: CatalogApi, useClass: MockCatalogApi },
    ],
  });
  const fixture = TestBed.createComponent(PlanPage);
  await settle(fixture);
  return fixture;
};

const host = (fixture: ComponentFixture<PlanPage>) => fixture.nativeElement as HTMLElement;
const button = (fixture: ComponentFixture<PlanPage>, label: string) =>
  [...host(fixture).querySelectorAll('button')].find((b) =>
    b.textContent?.includes(label),
  ) as HTMLButtonElement;
const setTime = (fixture: ComponentFixture<PlanPage>, id: string, value: string) => {
  const input = host(fixture).querySelector(`#${id}`) as HTMLInputElement;
  input.value = value;
  input.dispatchEvent(new Event('input'));
  fixture.detectChanges();
};
const submit = async (fixture: ComponentFixture<PlanPage>) => {
  host(fixture).querySelector('form')!.dispatchEvent(new Event('submit'));
  await settle(fixture);
};

describe('PlanPage', () => {
  beforeEach(() => localStorage.clear());

  it('muestra los intereses del catálogo y la ventana por defecto', async () => {
    const fixture = await setup();

    expect(host(fixture).textContent).toContain('Plazas y parques');
    expect((host(fixture).querySelector('#plan-start') as HTMLInputElement).value).toBe('09:00');
    expect((host(fixture).querySelector('#plan-end') as HTMLInputElement).value).toBe('15:00');
  });

  it('sin intereses o con más de 12 h no pide rutas y explica el motivo', async () => {
    const fixture = await setup();
    const suggest = vi.spyOn(TestBed.inject(ItineraryApi), 'suggest');

    await submit(fixture);
    expect(host(fixture).textContent).toContain('Elige al menos un interés');

    button(fixture, 'Plazas y parques').click();
    setTime(fixture, 'plan-start', '06:00');
    setTime(fixture, 'plan-end', '19:00');
    await submit(fixture);

    expect(host(fixture).textContent).toContain('como máximo 12 horas');
    expect(suggest).not.toHaveBeenCalled();
  });

  it('genera las dos rutas y al elegir una la guarda, la activa y abre el mapa', async () => {
    const fixture = await setup();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    button(fixture, 'Plazas y parques').click();
    button(fixture, 'Museos y cultura').click();
    fixture.detectChanges();
    await submit(fixture);

    expect(host(fixture).textContent).toContain('2 rutas para ti');
    expect(host(fixture).querySelectorAll('app-route-option-card')).toHaveLength(2);

    button(fixture, 'Elegir la opción A').click();
    await settle(fixture);

    const id = localStorage.getItem(ACTIVE_ITINERARY_KEY);
    expect(id).toMatch(/^mock-itinerary-/);
    expect(navigate).toHaveBeenCalledWith(['/route'], { queryParams: { id } });
  });

  it('si el back no puede armar dos rutas (422) sugiere ampliar el horario', async () => {
    const fixture = await setup();
    const notEnough: ApiError = {
      status: 422,
      code: 'ROUTES_NOT_GENERATED',
      message: 'No se pudieron generar las dos rutas solicitadas.',
      fieldErrors: {},
    };
    vi.spyOn(TestBed.inject(ItineraryApi), 'suggest').mockReturnValue(throwError(() => notEnough));

    button(fixture, 'Plazas y parques').click();
    await submit(fixture);

    expect(host(fixture).textContent).toContain('Amplía el horario');
    expect(host(fixture).querySelector('form')).not.toBeNull();
  });
});
