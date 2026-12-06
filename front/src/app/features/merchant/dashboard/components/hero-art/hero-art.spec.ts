import { TestBed } from '@angular/core/testing';
import { HeroArt } from './hero-art';

describe('HeroArt', () => {
  it('dibuja las tres composiciones (móvil, tableta y escritorio) con su franja de rombos', async () => {
    const fixture = TestBed.createComponent(HeroArt);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelectorAll('svg')).toHaveLength(3);
    const diamonds = [...root.querySelectorAll('path[fill="#0F6E6E"]')];
    // Cada rombo aporta un subtrazo cerrado «Z»: 22 en móvil, 43 en tableta y 60 en escritorio.
    expect(diamonds.map((path) => path.getAttribute('d')!.match(/Z/g)!.length)).toEqual([
      22, 43, 60,
    ]);
  });

  it('no estorba: no recibe clics ni se anuncia', async () => {
    const fixture = TestBed.createComponent(HeroArt);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;

    expect(host.getAttribute('aria-hidden')).toBe('true');
    expect(host.className).toContain('pointer-events-none');
  });
});
