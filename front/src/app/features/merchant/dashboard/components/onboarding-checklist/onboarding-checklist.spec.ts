import { TestBed } from '@angular/core/testing';
import { Onboarding } from '../../models/dashboard.model';
import { OnboardingChecklist } from './onboarding-checklist';

const onboarding: Onboarding = {
  completed: 2,
  total: 5,
  steps: [
    { id: 'account', label: 'Crear tu cuenta', done: true },
    { id: 'profile', label: 'Completar tu perfil', done: true },
    { id: 'story', label: 'Escribir la historia de tu local', done: false },
    { id: 'qr', label: 'Imprimir tu código QR', done: false },
    { id: 'promotion', label: 'Publicar otra promoción', done: false },
  ],
};

describe('OnboardingChecklist', () => {
  const render = async (value: Onboarding) => {
    const fixture = TestBed.createComponent(OnboardingChecklist);
    fixture.componentRef.setInput('onboarding', value);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  };

  it('lista los cinco pasos del mockup', async () => {
    const root = await render(onboarding);

    const steps = [...root.querySelectorAll('li')].map((li) =>
      li.textContent!.replace(/\s+/g, ' ').trim(),
    );
    expect(steps).toEqual([
      'Crear tu cuenta (completado)',
      'Completar tu perfil (completado)',
      'Escribir la historia de tu local (pendiente)',
      'Imprimir tu código QR (pendiente)',
      'Publicar otra promoción (pendiente)',
    ]);
  });

  it('la barra muestra 40 % y lo dice a los lectores de pantalla', async () => {
    const root = await render(onboarding);

    const bar = root.querySelector('[role="progressbar"]')!;
    expect(bar.getAttribute('aria-valuenow')).toBe('2');
    expect(bar.getAttribute('aria-valuemax')).toBe('5');
    expect(bar.getAttribute('aria-valuetext')).toBe('2 de 5 pasos completos');
    expect((bar.firstElementChild as HTMLElement).style.width).toBe('40%');
  });

  it('solo los pasos hechos llevan la marca de verificación', async () => {
    const root = await render(onboarding);

    expect(root.querySelectorAll('li app-icon')).toHaveLength(2);
  });

  it('con todo hecho la barra llega al 100 %', async () => {
    const root = await render({
      completed: 5,
      total: 5,
      steps: onboarding.steps.map((step) => ({ ...step, done: true })),
    });

    expect(
      (root.querySelector('[role="progressbar"]')!.firstElementChild as HTMLElement).style.width,
    ).toBe('100%');
  });
});
