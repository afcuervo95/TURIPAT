import { TestBed } from '@angular/core/testing';
import { QrCard } from './qr-card';

describe('QrCard', () => {
  const render = async (inputs: Record<string, unknown> = {}) => {
    const fixture = TestBed.createComponent(QrCard);
    fixture.componentRef.setInput('name', 'Taller de cerámica La Ceiba');
    fixture.componentRef.setInput('shortCode', 'CER-0042');
    for (const [key, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(key, value);
    }
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const buttons = [...root.querySelectorAll('button')];
    return { fixture, root, buttons };
  };

  it('muestra el QR, el nombre, el ID del local y la nota de resolución', async () => {
    const { root } = await render({ imageUrl: 'blob:qr' });

    const image = root.querySelector('img')!;
    expect(image.getAttribute('alt')).toBe('Código QR del local');
    expect(image.getAttribute('src')).toBe('blob:qr');
    const text = root.textContent!.replace(/\s+/g, ' ');
    expect(text).toContain('Taller de cerámica La Ceiba');
    expect(text).toContain('ID del local: CER-0042');
    expect(text).toContain('Imagen de alta resolución, 2000 × 2000 px.');
  });

  it('ofrece los dos botones de descarga y avisa a la página al pulsarlos', async () => {
    const { fixture, buttons } = await render({ imageUrl: 'blob:qr' });
    const png = vi.fn();
    const poster = vi.fn();
    fixture.componentInstance.downloadPng.subscribe(png);
    fixture.componentInstance.downloadPoster.subscribe(poster);

    expect(buttons.map((button) => button.textContent!.trim())).toEqual([
      'Descargar PNG',
      'PDF para imprimir',
    ]);
    buttons[0].click();
    buttons[1].click();

    expect(png).toHaveBeenCalledTimes(1);
    expect(poster).toHaveBeenCalledTimes(1);
  });

  it('sin imagen muestra un esqueleto y no deja bajar el PNG', async () => {
    const { root, buttons } = await render();

    expect(root.querySelector('img')).toBeNull();
    expect(root.querySelector('[aria-label="Cargando el código QR"]')).not.toBeNull();
    expect(buttons[0].disabled).toBe(true);
  });

  it('mientras prepara el PDF bloquea su botón y lo anuncia', async () => {
    const { buttons } = await render({ imageUrl: 'blob:qr', posterBusy: true });

    expect(buttons[1].disabled).toBe(true);
    expect(buttons[1].getAttribute('aria-busy')).toBe('true');
    expect(buttons[1].textContent!.trim()).toBe('Preparando PDF…');
  });
});
