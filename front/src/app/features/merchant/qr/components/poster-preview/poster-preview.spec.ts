import { TestBed } from '@angular/core/testing';
import { PosterPreview } from './poster-preview';

describe('PosterPreview', () => {
  it('explica qué trae el cartel y muestra su miniatura', async () => {
    const fixture = TestBed.createComponent(PosterPreview);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const text = root.textContent!.replace(/\s+/g, ' ');

    expect(text).toContain('Cartel listo para imprimir');
    expect(text).toContain(
      'El PDF incluye este cartel con tu QR, una ilustración del patrimonio de Pereira y una frase corta para invitar al turista.',
    );
    expect(text).toContain('Escanea y suma tu visita');
    expect(text).toContain('Turismo Patrimonial');
    expect(root.querySelector('app-poster-art')).not.toBeNull();
  });

  it('esconde la miniatura a los lectores de pantalla: solo es ilustrativa', async () => {
    const fixture = TestBed.createComponent(PosterPreview);
    await fixture.whenStable();

    const thumbnail = (fixture.nativeElement as HTMLElement).querySelector('[aria-hidden="true"]');
    expect(thumbnail?.textContent).toContain('Escanea y suma tu visita');
  });
});
