import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Sheet } from './sheet';

@Component({
  imports: [Sheet],
  template: `
    <app-sheet [(open)]="open" labelledBy="titulo">
      <h2 id="titulo">¿Usamos tu ubicación?</h2>
      <button type="button">Permitir</button>
    </app-sheet>
  `,
})
class Host {
  readonly open = signal(false);
}

describe('Sheet', () => {
  // jsdom no implementa showModal()/close(): se simulan.
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    });
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    });
  });

  async function setup() {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const dialog: HTMLDialogElement = fixture.nativeElement.querySelector('dialog');
    return { fixture, dialog };
  }

  it('se abre como modal y se asocia a su título', async () => {
    const { fixture, dialog } = await setup();
    expect(dialog.open).toBe(false);

    fixture.componentInstance.open.set(true);
    await fixture.whenStable();

    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalled();
    expect(dialog.open).toBe(true);
    expect(dialog.getAttribute('aria-labelledby')).toBe('titulo');
  });

  it('se cierra al cambiar open a false', async () => {
    const { fixture, dialog } = await setup();
    fixture.componentInstance.open.set(true);
    await fixture.whenStable();

    fixture.componentInstance.open.set(false);
    await fixture.whenStable();

    expect(dialog.open).toBe(false);
  });

  it('actualiza open cuando el navegador lo cierra (Escape)', async () => {
    const { fixture, dialog } = await setup();
    fixture.componentInstance.open.set(true);
    await fixture.whenStable();

    dialog.close();
    await fixture.whenStable();

    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('se cierra al tocar el fondo, pero no al tocar el contenido', async () => {
    const { fixture, dialog } = await setup();
    fixture.componentInstance.open.set(true);
    await fixture.whenStable();

    dialog.querySelector('button')?.click();
    expect(fixture.componentInstance.open()).toBe(true);

    dialog.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    expect(fixture.componentInstance.open()).toBe(false);
  });
});
