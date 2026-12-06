import { TestBed } from '@angular/core/testing';
import { HowToSteps } from './how-to-steps';

describe('HowToSteps', () => {
  it('lista los 3 pasos en orden, cada uno con su número', async () => {
    const fixture = TestBed.createComponent(HowToSteps);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('h2')?.textContent).toBe('Cómo usarlo');
    const items = [...root.querySelectorAll('li')];
    expect(items.map((li) => li.children[0].textContent!.trim())).toEqual(['1', '2', '3']);
    expect(items.map((li) => li.children[1].textContent!.trim())).toEqual([
      'Descarga el PNG o el PDF e imprímelo en tamaño media carta o mayor.',
      'Ponlo en un lugar visible, a la altura de los ojos y con buena luz, cerca de la entrada o de la caja.',
      'El turista lo escanea con la cámara de la app. Solo cuenta si está a menos de 50 m de tu local.',
    ]);
  });
});
