import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PlaceSummary } from '@shared/models/place-summary.model';
import { PlaceCard } from './place-card';

const PLACE: PlaceSummary = {
  id: 'museo',
  name: 'Museo Lucy Tejada',
  category: 'Arte y cultura',
  tone: 'sea',
  distanceLabel: '900 m',
  lessCrowded: true,
};

describe('PlaceCard', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  async function setup(place: PlaceSummary, link: unknown = null) {
    const fixture = TestBed.createComponent(PlaceCard);
    fixture.componentRef.setInput('place', place);
    fixture.componentRef.setInput('link', link);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('muestra nombre, categoría, distancia y etiqueta', async () => {
    const element = await setup(PLACE);
    expect(element.textContent).toContain('Museo Lucy Tejada');
    expect(element.textContent).toContain('Arte y cultura');
    expect(element.textContent).toContain('900 m');
    expect(element.textContent).toContain('Menos concurrido');
  });

  it('oculta la distancia y la etiqueta si no aplican', async () => {
    const element = await setup({ ...PLACE, distanceLabel: null, lessCrowded: false });
    expect(element.textContent).not.toContain('·');
    expect(element.textContent).not.toContain('Menos concurrido');
  });

  it('con link, toda la fila es un enlace', async () => {
    const element = await setup(PLACE, ['/place', 'museo']);
    expect(element.querySelector('a')?.getAttribute('href')).toBe('/place/museo');
  });
});
