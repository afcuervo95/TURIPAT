import { TestBed } from '@angular/core/testing';
import { MOCK_ROUTES } from '@core/mocks/mock-itinerary.data';
import { RouteOption } from '@core/models/itinerary.model';
import { RouteOptionCard } from './route-option-card';

const route = MOCK_ROUTES[1]!;
const option: RouteOption = {
  key: 'B',
  label: 'Ruta menos concurrida',
  summary: 'Prioriza lugares con menor popularidad.',
  quietPlacesCount: 2,
  totals: route.totals,
  stops: [...route.stops].reverse(),
};

describe('RouteOptionCard', () => {
  const create = (selected = false, disabled = false) => {
    const fixture = TestBed.createComponent(RouteOptionCard);
    fixture.componentRef.setInput('option', option);
    fixture.componentRef.setInput('selected', selected);
    fixture.componentRef.setInput('disabled', disabled);
    fixture.detectChanges();
    return fixture;
  };

  it('muestra opción, nombre, paradas y etiquetas', () => {
    const host = create().nativeElement as HTMLElement;

    expect(host.textContent).toContain('Opción B');
    expect(host.textContent).toContain('Ruta menos concurrida');
    expect(host.textContent).toContain(`${route.stops.length} paradas`);
    expect(host.textContent).toContain('2 lugares tranquilos');
    expect(host.textContent).toContain('Abiertos en tu horario');
  });

  it('marca la opción seleccionada y emite choose al pulsarla', () => {
    const fixture = create(true);
    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    let chosen = false;
    fixture.componentInstance.choose.subscribe(() => (chosen = true));

    expect(button.getAttribute('aria-pressed')).toBe('true');
    button.click();
    expect(chosen).toBe(true);
  });

  it('se bloquea mientras se guarda', () => {
    const button = create(false, true).nativeElement.querySelector('button') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });
});
