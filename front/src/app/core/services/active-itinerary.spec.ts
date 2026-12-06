import { TestBed } from '@angular/core/testing';
import { ACTIVE_ITINERARY_KEY, ActiveItineraryService } from './active-itinerary';

describe('ActiveItineraryService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  it('recuerda la ruta activa en localStorage', () => {
    const service = TestBed.inject(ActiveItineraryService);

    service.set('r1');

    expect(service.id()).toBe('r1');
    expect(localStorage.getItem(ACTIVE_ITINERARY_KEY)).toBe('r1');
  });

  it('la lee al arrancar y se puede olvidar', () => {
    localStorage.setItem(ACTIVE_ITINERARY_KEY, 'r2');
    const service = TestBed.inject(ActiveItineraryService);

    expect(service.id()).toBe('r2');
    service.clear();
    expect(service.id()).toBeNull();
    expect(localStorage.getItem(ACTIVE_ITINERARY_KEY)).toBeNull();
  });
});
