import { TestBed } from '@angular/core/testing';
import { LocationPermission } from './location-permission';

describe('LocationPermission', () => {
  async function setup() {
    const fixture = TestBed.createComponent(LocationPermission);
    fixture.componentRef.setInput('titleId', 'permiso-titulo');
    await fixture.whenStable();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('pone el id en el título para que la hoja lo anuncie', async () => {
    const { element } = await setup();
    expect(element.querySelector('h2')?.id).toBe('permiso-titulo');
  });

  it('emite allow y dismiss', async () => {
    const { fixture, element } = await setup();
    const allow = vi.fn();
    const dismiss = vi.fn();
    fixture.componentInstance.allow.subscribe(allow);
    fixture.componentInstance.dismiss.subscribe(dismiss);

    const [allowButton, dismissButton] = Array.from(element.querySelectorAll('button'));
    allowButton.click();
    dismissButton.click();

    expect(allow).toHaveBeenCalledOnce();
    expect(dismiss).toHaveBeenCalledOnce();
  });

  it('avisa que el enlace a la ley se abre en otra pestaña', async () => {
    const { element } = await setup();
    const link = element.querySelector('a');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.textContent).toContain('se abre en otra pestaña');
  });
});
