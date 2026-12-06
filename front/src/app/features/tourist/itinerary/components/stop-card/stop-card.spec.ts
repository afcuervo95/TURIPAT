import { TestBed } from '@angular/core/testing';
import { ItineraryStop } from '../../models/itinerary.model';
import { StopCard } from './stop-card';

describe('StopCard', () => {
  const stop: ItineraryStop = {
    id: 'stop-1',
    name: 'Plaza de Bolívar',
    category: 'Plazas y parques',
    visitMinutes: 30,
    distanceMeters: 600,
    travelMinutes: 8,
    arrivalTime: '10:35',
    lat: 4.8137,
    lng: -75.6954,
    quiet: false,
    selected: false,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [StopCard] }).compileComponents();
  });

  function create(value: ItineraryStop = stop) {
    const fixture = TestBed.createComponent(StopCard);
    fixture.componentRef.setInput('stop', value);
    fixture.componentRef.setInput('order', 1);
    fixture.detectChanges();
    return fixture;
  }

  it('should create', () => {
    expect(create().componentInstance).toBeTruthy();
  });

  it('should show the name with arrival, category, visit time and distance', () => {
    const text = create().nativeElement.textContent as string;
    expect(text).toContain('Plaza de Bolívar');
    expect(text).toContain('10:35 · Plazas y parques · 30 min · 600 m');
  });

  it('omits what is missing (first stop without category or distance)', () => {
    const text = create({ ...stop, category: '', distanceMeters: 0, arrivalTime: null })
      .nativeElement.textContent as string;
    expect(text).toContain('30 min');
    expect(text).not.toContain('·');
  });

  it('should emit remove when the delete button is pressed', () => {
    const fixture = create();
    let emitted = false;
    fixture.componentInstance.remove.subscribe(() => (emitted = true));
    (
      fixture.nativeElement.querySelector('button[aria-label^="Quitar"]') as HTMLButtonElement
    ).click();
    expect(emitted).toBe(true);
  });

  it('should emit grab when the drag handle is pressed', () => {
    const fixture = create();
    let emitted = false;
    fixture.componentInstance.grab.subscribe(() => (emitted = true));
    (
      fixture.nativeElement.querySelector('button[aria-label^="Reordenar"]') as HTMLButtonElement
    ).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(emitted).toBe(true);
  });

  it('should emit choose when the stop is tapped (destination of «Cómo llegar»)', () => {
    const fixture = create();
    let emitted = false;
    fixture.componentInstance.choose.subscribe(() => (emitted = true));
    (
      fixture.nativeElement.querySelector('button[aria-label^="Elegir"]') as HTMLButtonElement
    ).click();
    expect(emitted).toBe(true);
  });
});
