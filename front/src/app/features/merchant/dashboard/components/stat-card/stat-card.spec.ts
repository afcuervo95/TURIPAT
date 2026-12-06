import { TestBed } from '@angular/core/testing';
import { StatCard } from './stat-card';

describe('StatCard', () => {
  it('muestra la etiqueta, la cifra y su contexto', async () => {
    const fixture = TestBed.createComponent(StatCard);
    fixture.componentRef.setInput('label', 'Visitas (check-ins)');
    fixture.componentRef.setInput('value', '165');
    fixture.componentRef.setInput('hint', 'Últimos 7 días');
    await fixture.whenStable();

    const text = (fixture.nativeElement as HTMLElement).textContent!;
    expect(text).toContain('Visitas (check-ins)');
    expect(text).toContain('165');
    expect(text).toContain('Últimos 7 días');
  });
});
