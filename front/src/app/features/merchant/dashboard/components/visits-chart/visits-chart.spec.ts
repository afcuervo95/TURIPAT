import { TestBed } from '@angular/core/testing';
import { DailyVisits } from '../../models/dashboard.model';
import { VisitsChart } from './visits-chart';

const week = (visits: number[]): DailyVisits[] =>
  visits.map((value, index) => ({
    date: `2026-10-${14 + index}`,
    weekday: index + 1,
    visits: value,
  }));

describe('VisitsChart', () => {
  const render = async (visits: number[]) => {
    const fixture = TestBed.createComponent(VisitsChart);
    fixture.componentRef.setInput('days', week(visits));
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  };

  it('dibuja siete barras con las etiquetas Lun a Dom', async () => {
    const root = await render([14, 18, 12, 22, 31, 40, 28]);

    expect(root.textContent).toContain('Visitas por día');
    expect(root.textContent).toContain('Datos anónimos y agregados');
    const labels = [...root.querySelectorAll('div.mt-2 > span')].map((span) => span.textContent);
    expect(labels).toEqual(['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']);
    expect(root.querySelectorAll('div.rounded-\\[5px\\]')).toHaveLength(7);
  });

  it('el eje Y va de 0 a 40 como en el mockup', async () => {
    const root = await render([14, 18, 12, 22, 31, 40, 28]);

    const ticks = [...root.querySelectorAll('div.border-t > span')].map((span) =>
      span.textContent!.trim(),
    );
    expect(ticks).toEqual(['0', '10', '20', '30', '40']);
  });

  it('resalta con el degradado solo las 3 barras más altas y escala las alturas', async () => {
    const root = await render([14, 18, 12, 22, 31, 40, 28]);

    const bars = [...root.querySelectorAll<HTMLElement>('div.rounded-\\[5px\\]')];
    expect(bars.map((bar) => bar.className.includes('from-accent'))).toEqual([
      false,
      false,
      false,
      false,
      true,
      true,
      true,
    ]);
    expect(bars[5]!.style.height).toBe('100%');
    expect(bars[0]!.style.height).toBe('35%');
  });

  it('para lectores de pantalla es una sola imagen con todos los valores', async () => {
    const root = await render([14, 18, 12, 22, 31, 40, 28]);

    const image = root.querySelector('[role="img"]')!;
    expect(image.getAttribute('aria-label')).toBe('Visitas por día: 14, 18, 12, 22, 31, 40 y 28');
  });

  it('sin visitas avisa en lugar de mostrar un eje vacío sin explicación', async () => {
    const root = await render([0, 0, 0, 0, 0, 0, 0]);

    expect(root.textContent).toContain('Aún no hay visitas en los últimos 7 días.');
    const ticks = [...root.querySelectorAll('div.border-t > span')].map((span) =>
      span.textContent!.trim(),
    );
    expect(ticks).toEqual(['0', '1', '2', '3', '4']);
  });
});
