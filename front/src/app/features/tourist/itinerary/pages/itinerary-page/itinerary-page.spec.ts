import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { MOCK_DELAY_MS } from '@core/mocks/mock-auth.api';
import { MockItineraryApi } from '@core/mocks/mock-itinerary.api';
import { MOCK_ROUTES } from '@core/mocks/mock-itinerary.data';
import { ApiError } from '@core/models/api.model';
import { ACTIVE_ITINERARY_KEY } from '@core/services/active-itinerary';
import { ItineraryApi } from '@core/services/itinerary.api';
import { ItineraryPage } from './itinerary-page';

/** Página abierta con `?id=` (o sin él) sobre el mock de `/itineraries` (misma forma que el back). */
const setup = async (id: string | null, api: unknown = null) => {
  TestBed.configureTestingModule({
    imports: [ItineraryPage],
    providers: [
      provideRouter([]),
      { provide: MOCK_DELAY_MS, useValue: 0 },
      api
        ? { provide: ItineraryApi, useValue: api }
        : { provide: ItineraryApi, useClass: MockItineraryApi },
      {
        provide: ActivatedRoute,
        useValue: { queryParamMap: of(convertToParamMap(id ? { id } : {})) },
      },
    ],
  });
  const fixture = TestBed.createComponent(ItineraryPage);
  await settle(fixture);
  return fixture;
};

/** Deja correr las respuestas del mock (timers en 0) y redibuja. */
const settle = async (fixture: ComponentFixture<ItineraryPage>) => {
  for (let i = 0; i < 3; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await fixture.whenStable();
    fixture.detectChanges();
  }
};

const host = (fixture: ComponentFixture<ItineraryPage>) => fixture.nativeElement as HTMLElement;
const text = (fixture: ComponentFixture<ItineraryPage>) => host(fixture).textContent ?? '';
const stopNames = (fixture: ComponentFixture<ItineraryPage>) =>
  [...host(fixture).querySelectorAll('app-stop-card b')].map((b) => b.textContent?.trim());
const button = (fixture: ComponentFixture<ItineraryPage>, label: string) =>
  [...host(fixture).querySelectorAll('button')].find((b) =>
    b.textContent?.includes(label),
  ) as HTMLButtonElement;

describe('ItineraryPage', () => {
  beforeEach(() => localStorage.clear());

  it('shows the real route of ?id= with its totals and stops in order', async () => {
    const fixture = await setup('mock-itinerary-1');

    expect(text(fixture)).toContain('Centro histórico');
    expect(text(fixture)).toContain('5 paradas');
    expect(stopNames(fixture)[0]).toBe('Centro Cultural Lucy Tejada');
    expect(text(fixture)).toContain('Museos y cultura');
    expect(localStorage.getItem(ACTIVE_ITINERARY_KEY)).toBe('mock-itinerary-1');
  });

  it('without ?id= opens the active route of the device', async () => {
    localStorage.setItem(ACTIVE_ITINERARY_KEY, 'mock-itinerary-2');

    const fixture = await setup(null);

    expect(stopNames(fixture)).toEqual([
      'Parque Olaya Herrera',
      'Taller Artesanal Guadua Viva (demo)',
      'Biblioteca Pública Ramón Correa Mejía',
    ]);
  });

  it('without any route shows the empty state with the way to create one', async () => {
    const fixture = await setup(null);

    expect(text(fixture)).toContain('Aún no tienes una ruta abierta');
    expect(host(fixture).querySelector('a[href="/history"]')).not.toBeNull();
  });

  it('a route that no longer exists stops being the active one', async () => {
    localStorage.setItem(ACTIVE_ITINERARY_KEY, 'ruta-borrada');

    const fixture = await setup(null);

    expect(text(fixture)).toContain('Esa ruta ya no está disponible');
    expect(localStorage.getItem(ACTIVE_ITINERARY_KEY)).toBeNull();
  });

  it('«Optimizar ruta» reorders with the back and says how much shorter it is', async () => {
    const fixture = await setup('mock-itinerary-1');
    const before = stopNames(fixture);

    button(fixture, 'Optimizar ruta').click();
    await settle(fixture);

    expect(stopNames(fixture)).not.toEqual(before);
    expect(text(fixture)).toContain('Ruta optimizada');
    expect(text(fixture)).toContain('Orden optimizado');
  });

  it('if no order fits the opening hours, keeps the route and shows the reason (409)', async () => {
    const detail = MOCK_ROUTES[0];
    const conflict: ApiError = {
      status: 409,
      code: 'CONFLICT',
      message: 'No hay un orden en que todas las paradas estén abiertas dentro de tu horario.',
      fieldErrors: {},
    };
    const fixture = await setup('mock-itinerary-1', {
      detail: () => of(detail),
      optimize: () => throwError(() => conflict),
    });
    const before = stopNames(fixture);

    button(fixture, 'Optimizar ruta').click();
    await settle(fixture);

    expect(text(fixture)).toContain('No hay un orden en que todas las paradas');
    expect(stopNames(fixture)).toEqual(before);
  });

  it('removing a stop offers a similar place; accepting puts it in the same position', async () => {
    const fixture = await setup('mock-itinerary-1');
    const removed = stopNames(fixture)[1];

    (
      host(fixture).querySelectorAll('button[aria-label^="Quitar"]')[1] as HTMLButtonElement
    ).click();
    await settle(fixture);
    expect(host(fixture).querySelector('app-replace-sheet')).not.toBeNull();
    const suggested =
      host(fixture).querySelector('app-replace-sheet b.text-base')?.textContent ?? '';
    expect(suggested).not.toBe('');

    button(fixture, 'Sí, agregarlo').click();
    await settle(fixture);

    expect(host(fixture).querySelector('app-replace-sheet')).toBeNull();
    expect(stopNames(fixture)).toHaveLength(5);
    expect(stopNames(fixture)).not.toContain(removed);
    expect(stopNames(fixture)[1]).toBe(suggested.trim());
  });

  it('declining the suggestion removes the stop for real', async () => {
    const fixture = await setup('mock-itinerary-1');
    const removed = stopNames(fixture)[0];

    (host(fixture).querySelector('button[aria-label^="Quitar"]') as HTMLButtonElement).click();
    await settle(fixture);
    button(fixture, 'No, dejar la ruta así').click();
    await settle(fixture);

    expect(stopNames(fixture)).toHaveLength(4);
    expect(stopNames(fixture)).not.toContain(removed);
    expect(text(fixture)).toContain('4 paradas');
  });

  it('moving a stop with the keyboard saves the new order', async () => {
    const fixture = await setup('mock-itinerary-1');
    const [first, second] = stopNames(fixture);

    (
      host(fixture).querySelector('button[aria-label^="Reordenar"]') as HTMLButtonElement
    ).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await settle(fixture);

    expect(stopNames(fixture).slice(0, 2)).toEqual([second, first]);
    const stored = JSON.parse(localStorage.getItem('turipat.mock.routes') ?? '[]') as {
      id: string;
      stops: { name: string }[];
    }[];
    expect(stored.find((route) => route.id === 'mock-itinerary-1')?.stops[0]?.name).toBe(second);
  });

  it('«Cómo llegar» opens Google Maps towards the chosen stop', async () => {
    const tab = { location: { href: '' }, close: vi.fn() };
    const open = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
    const fixture = await setup('mock-itinerary-1');

    (
      host(fixture).querySelectorAll('button[aria-label^="Elegir"]')[2] as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    button(fixture, 'Cómo llegar').click();
    await settle(fixture);

    expect(open).toHaveBeenCalledWith('', '_blank');
    expect(tab.location.href).toMatch(
      /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=4\.8111,-75\.693&travelmode=walking$/,
    );
    open.mockRestore();
  });

  it('should resize the stops panel when the separator arrow keys are pressed', async () => {
    const fixture = await setup('mock-itinerary-1');
    const separator = host(fixture).querySelector('[role="separator"]') as HTMLElement;
    const root = host(fixture).firstElementChild as HTMLElement;
    const initial = root.style.getPropertyValue('--panel-w');

    separator.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
    fixture.detectChanges();
    const wider = root.style.getPropertyValue('--panel-w');
    separator.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    fixture.detectChanges();

    expect(wider).not.toBe(initial);
    expect(root.style.getPropertyValue('--panel-w')).toBe(initial);
  });
});
