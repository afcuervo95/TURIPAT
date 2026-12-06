import { TestBed } from '@angular/core/testing';
import { ItineraryCard } from './itinerary-card';

describe('ItineraryCard', () => {
  const itinerary = {
    id: 'itinerary-1',
    title: 'Centro vivo',
    dateLabel: 'Hoy',
    stopCount: 6,
    durationMinutes: 220,
    distanceMeters: 4200,
    active: true,
    art: 'temple' as const,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ItineraryCard] }).compileComponents();
  });

  function create() {
    const fixture = TestBed.createComponent(ItineraryCard);
    fixture.componentRef.setInput('itinerary', itinerary);
    fixture.detectChanges();
    return fixture;
  }

  it('should create', () => {
    expect(create().componentInstance).toBeTruthy();
  });

  it('should show the title, stats and active badge', () => {
    const text = create().nativeElement.textContent as string;
    expect(text).toContain('Centro vivo');
    expect(text).toContain('6 paradas');
    expect(text).toContain('3 h 40 min');
    expect(text).toContain('4,2 km');
    expect(text).toContain('En curso');
    expect(text).toContain('Seguir en el mapa');
  });
});
