import { TestBed } from '@angular/core/testing';
import { HomeHero } from './home-hero';

describe('HomeHero', () => {
  it('muestra la marca y oculta la ilustración a lectores de pantalla', async () => {
    const fixture = TestBed.createComponent(HomeHero);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('Turismo Patrimonial');
    expect(element.querySelector('svg[viewBox="0 0 390 171"]')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
  });
});
