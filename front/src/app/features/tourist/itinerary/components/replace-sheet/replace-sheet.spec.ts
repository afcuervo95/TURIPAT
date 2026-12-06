import { TestBed } from '@angular/core/testing';
import { PlaceSuggestion } from '../../models/itinerary.model';
import { ReplaceSheet } from './replace-sheet';

describe('ReplaceSheet', () => {
  const notice = {
    removedName: 'Taller de cerámica La Ceiba',
    newTotalMinutes: 185,
    newTotalMeters: 3600,
  };
  const suggestion: PlaceSuggestion = {
    id: 'place-9',
    name: 'Taller de tejidos Don Elías',
    category: 'Artesanías',
    distanceMeters: 450,
    visitMinutes: 35,
    openInWindow: true,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ReplaceSheet] }).compileComponents();
  });

  /** `'searching'` deja la sugerencia en `undefined` (todavía buscando). */
  function create(
    value: PlaceSuggestion | null | 'searching' = suggestion,
    message: string | null = null,
  ) {
    const fixture = TestBed.createComponent(ReplaceSheet);
    fixture.componentRef.setInput('notice', notice);
    fixture.componentRef.setInput('suggestion', value === 'searching' ? undefined : value);
    fixture.componentRef.setInput('message', message);
    fixture.detectChanges();
    return fixture;
  }

  const buttons = (fixture: ReturnType<typeof create>) => [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll('button'),
  ];

  it('should create', () => {
    expect(create().componentInstance).toBeTruthy();
  });

  it('should show the updated summary and the suggestion with its category', () => {
    const text = create().nativeElement.textContent as string;
    expect(text).toContain('3 h 05 min');
    expect(text).toContain('3,6 km');
    expect(text).toContain('Taller de tejidos Don Elías');
    expect(text).toContain('Artesanías · 450 m · 35 min');
    expect(text).toContain('de artesanías');
    expect(text).toContain('Abierto en tu horario');
  });

  it('should emit accept and dismiss from its actions', () => {
    const fixture = create();
    const events: string[] = [];
    fixture.componentInstance.accept.subscribe(() => events.push('accept'));
    fixture.componentInstance.dismiss.subscribe(() => events.push('dismiss'));

    buttons(fixture)
      .find((b) => b.textContent?.includes('Sí, agregarlo'))!
      .click();
    buttons(fixture)
      .find((b) => b.textContent?.includes('No, dejar'))!
      .click();

    expect(events).toEqual(['accept', 'dismiss']);
  });

  it('while searching shows a waiting state without the accept action', () => {
    const fixture = create('searching');
    const text = fixture.nativeElement.textContent as string;

    expect(text).toContain('Buscando un lugar parecido');
    expect(buttons(fixture).some((b) => b.textContent?.includes('Sí, agregarlo'))).toBe(false);
    expect(buttons(fixture).find((b) => b.textContent?.includes('Entendido'))!.disabled).toBe(true);
  });

  it('without suggestions explains why and only offers to close', () => {
    const fixture = create(null, 'No hay un lugar similar, cercano y abierto en tu horario.');
    let dismissed = false;
    fixture.componentInstance.dismiss.subscribe(() => (dismissed = true));

    expect(fixture.nativeElement.textContent).toContain('No hay un lugar similar');
    buttons(fixture)
      .find((b) => b.textContent?.includes('Entendido'))!
      .click();
    expect(dismissed).toBe(true);
  });
});
