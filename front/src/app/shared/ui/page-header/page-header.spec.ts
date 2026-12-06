import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PageHeader } from './page-header';

describe('PageHeader', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: [provideRouter([])] }));

  async function setup(inputs: Record<string, unknown>) {
    const fixture = TestBed.createComponent(PageHeader);
    for (const [name, value] of Object.entries(inputs)) fixture.componentRef.setInput(name, value);
    await fixture.whenStable();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('muestra el título y el subtítulo', async () => {
    const { element } = await setup({ heading: 'Tu recorrido', subtitle: '10:00 a. m.' });
    expect(element.querySelector('h1')?.textContent).toContain('Tu recorrido');
    expect(element.textContent).toContain('10:00 a. m.');
  });

  it('con backLink, el botón volver es un enlace', async () => {
    const { element } = await setup({ heading: 'X', backLink: '/' });
    const link = element.querySelector('a');
    expect(link?.getAttribute('href')).toBe('/');
    expect(link?.getAttribute('aria-label')).toBe('Volver');
  });

  it('sin backLink, emite back al tocar el botón', async () => {
    const { fixture, element } = await setup({ heading: 'X', backLabel: 'Cancelar' });
    const spy = vi.fn();
    fixture.componentInstance.back.subscribe(spy);

    const button = element.querySelector('button');
    expect(button?.getAttribute('aria-label')).toBe('Cancelar');
    button?.click();

    expect(spy).toHaveBeenCalledOnce();
  });

  it('oculta el botón con showBack en false', async () => {
    const { element } = await setup({ heading: 'X', showBack: false });
    expect(element.querySelector('a, button')).toBeNull();
  });
});
