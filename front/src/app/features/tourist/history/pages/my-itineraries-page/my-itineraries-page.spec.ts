import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { Page } from '@core/models/api.model';
import { ItinerarySummary } from '@core/models/itinerary.model';
import { ItineraryApi } from '@core/services/itinerary.api';
import { MyItinerariesPage } from './my-itineraries-page';

const summary = (id: string, title: string): ItinerarySummary => ({
  id,
  clientId: 'client-1',
  title,
  date: '2026-12-05',
  startTime: '10:00',
  endTime: '16:00',
  stops: 4,
  durationMinutes: 290,
  distanceM: 3200,
  savedAt: null,
});

const pageOf = (items: readonly ItinerarySummary[]): Page<ItinerarySummary> => ({
  items: [...items],
  pagination: { page: 1, limit: 20, total: items.length, totalPages: 1 },
});

const api = {
  list: () => of(pageOf([summary('it-1', 'Centro vivo'), summary('it-2', 'Artesanos y café')])),
  remove: () => of(undefined),
};

describe('MyItinerariesPage', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MyItinerariesPage],
      providers: [{ provide: ItineraryApi, useValue: api }],
    }).compileComponents();
  });

  it('should create', () => {
    const fixture = TestBed.createComponent(MyItinerariesPage);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should render the itineraries from the team data layer', async () => {
    const fixture = TestBed.createComponent(MyItinerariesPage);
    await fixture.whenStable();
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Mis itinerarios');
    expect(text).toContain('Centro vivo');
    expect(text).toContain('Artesanos y café');
    expect(text).toContain('4 paradas');
    expect(text).toContain('5 de diciembre');
  });

  it('should remove an itinerary from the list', async () => {
    const fixture = TestBed.createComponent(MyItinerariesPage);
    await fixture.whenStable();
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    (
      host.querySelector(
        'button[aria-label="Eliminar itinerario Centro vivo"]',
      ) as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    expect(host.textContent).not.toContain('Centro vivo');
  });

  it('«Cargar en el mapa» abre la ruta en /route?id=', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(MyItinerariesPage);
    await fixture.whenStable();
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;

    (host.querySelector('app-itinerary-card button') as HTMLButtonElement).click();

    expect(navigate).toHaveBeenCalledWith(['/route'], { queryParams: { id: 'it-1' } });
  });

  it('sin sesión dice que las rutas están en este dispositivo (sin correos de ejemplo)', async () => {
    const fixture = TestBed.createComponent(MyItinerariesPage);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Guardadas en este dispositivo');
    expect(fixture.nativeElement.textContent).not.toContain('camila@correo.com');
  });
});
