import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActionBar } from './action-bar';

@Component({
  imports: [ActionBar],
  template: `
    <app-action-bar [hint]="hint()">
      <button type="button">Cómo llegar</button>
      <button type="button">Obtener cupón</button>
    </app-action-bar>
  `,
})
class Host {
  readonly hint = signal<string | null>('Verás al menos 2 opciones.');
}

describe('ActionBar', () => {
  async function setup() {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    return { fixture, element: fixture.nativeElement as HTMLElement };
  }

  it('proyecta los botones y muestra el texto de ayuda', async () => {
    const { element } = await setup();
    const buttons = Array.from(element.querySelectorAll('button')).map((b) => b.textContent);
    expect(buttons).toEqual(['Cómo llegar', 'Obtener cupón']);
    expect(element.textContent).toContain('Verás al menos 2 opciones.');
  });

  it('oculta el texto de ayuda si no hay', async () => {
    const { fixture, element } = await setup();
    fixture.componentInstance.hint.set(null);
    await fixture.whenStable();
    expect(element.querySelector('p')).toBeNull();
  });

  it('va dentro del contenido, no fija sobre la pantalla', async () => {
    const { element } = await setup();
    expect(element.querySelector('.fixed')).toBeNull();
  });
});
