import { TestBed } from '@angular/core/testing';
import { DashboardHero } from './dashboard-hero';

describe('DashboardHero', () => {
  const render = async (inputs: {
    name: string;
    today: string;
    hasPlace: boolean;
    visits: number;
  }) => {
    const fixture = TestBed.createComponent(DashboardHero);
    for (const [key, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(key, value);
    }
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  };

  it('muestra la fecha, el saludo y la frase de la semana (mockup M03)', async () => {
    const root = await render({
      name: 'La Ceiba',
      today: '2026-10-20',
      hasPlace: true,
      visits: 165,
    });

    expect(root.textContent).toContain('Martes 20 de octubre');
    expect(root.querySelector('h1')?.textContent).toBe('Hola, La Ceiba');
    expect(root.textContent).toContain('Esta semana te visitaron 165 turistas. ¡Vas muy bien!');
  });

  it('sin local invita a registrarlo en «Mi negocio»', async () => {
    const root = await render({
      name: 'La Ceiba',
      today: '2026-10-20',
      hasPlace: false,
      visits: 0,
    });

    expect(root.textContent).toContain('«Mi negocio»');
  });

  it('la ilustración es decorativa y va oculta para lectores de pantalla', async () => {
    const root = await render({ name: 'La Ceiba', today: '2026-10-20', hasPlace: true, visits: 1 });

    expect(root.querySelector('app-hero-art')?.getAttribute('aria-hidden')).toBe('true');
  });
});
