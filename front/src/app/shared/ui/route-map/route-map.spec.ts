import { TestBed } from '@angular/core/testing';
import { RouteMap, RouteMapStop } from './route-map';

describe('RouteMap', () => {
  const stops: readonly RouteMapStop[] = [
    { id: 'stop-1', name: 'Plaza de Bolívar', lat: 4.8141, lng: -75.6946, quiet: false },
    { id: 'stop-2', name: 'Museo Lucy Tejada', lat: 4.8135, lng: -75.6932, quiet: true },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [RouteMap] }).compileComponents();
  });

  function create() {
    const fixture = TestBed.createComponent(RouteMap);
    fixture.componentRef.setInput('stops', stops);
    fixture.detectChanges();
    return fixture;
  }

  it('should create', () => {
    expect(create().componentInstance).toBeTruthy();
  });

  it('should render the map container with an accessible label', () => {
    const el = create().nativeElement.querySelector('.tpt-map') as HTMLElement;
    expect(el.getAttribute('role')).toBe('img');
    expect(el.getAttribute('aria-label')).toContain('Mapa');
  });

  it('should draw direction arrows along the route', async () => {
    const fixture = create();
    await fixture.whenStable();
    const arrows = fixture.nativeElement.querySelectorAll('.tpt-map-arrow');
    expect(arrows.length).toBeGreaterThan(0);
  });

  it('should switch the map style when a style button is pressed', async () => {
    const fixture = create();
    await fixture.whenStable();
    const buttons = fixture.nativeElement.querySelectorAll(
      '.tpt-map-style button',
    ) as NodeListOf<HTMLButtonElement>;
    expect(buttons.length).toBe(2);
    expect(buttons[0].getAttribute('aria-pressed')).toBe('true');
    buttons[1].click();
    fixture.detectChanges();
    expect(buttons[1].getAttribute('aria-pressed')).toBe('true');
    expect(buttons[0].getAttribute('aria-pressed')).toBe('false');
  });

  it('should redraw the pins when the stop order changes', async () => {
    const fixture = create();
    await fixture.whenStable();
    const titles = () =>
      [...fixture.nativeElement.querySelectorAll('.tpt-map-pin')].map((el) =>
        el.getAttribute('title'),
      );
    expect(titles()).toEqual(['Plaza de Bolívar', 'Museo Lucy Tejada']);
    fixture.componentRef.setInput('stops', [...stops].reverse());
    fixture.detectChanges();
    await fixture.whenStable();
    expect(titles()).toEqual(['Museo Lucy Tejada', 'Plaza de Bolívar']);
  });
});
