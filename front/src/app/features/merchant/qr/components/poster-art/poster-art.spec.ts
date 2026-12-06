import { TestBed } from '@angular/core/testing';
import { PosterArt } from './poster-art';

describe('PosterArt', () => {
  it('dibuja la ilustración de 170 × 96 y se oculta a los lectores de pantalla', async () => {
    const fixture = TestBed.createComponent(PosterArt);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('svg')?.getAttribute('viewBox')).toBe('0 0 170 96');
  });

  it('pone 10 rombos en la franja y 11 marcas en el tronco', async () => {
    const fixture = TestBed.createComponent(PosterArt);
    await fixture.whenStable();
    const paths = [...(fixture.nativeElement as HTMLElement).querySelectorAll('path')].map(
      (path) => path.getAttribute('d') ?? '',
    );

    expect(paths.find((d) => d.startsWith('M8 0 L12 4'))?.match(/Z/g)).toHaveLength(10);
    expect(paths.find((d) => d.startsWith('M-2 -15 H3'))?.match(/H3/g)).toHaveLength(11);
  });
});
