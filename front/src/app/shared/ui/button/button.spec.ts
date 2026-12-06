import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Button, ButtonVariant } from './button';

@Component({
  imports: [Button],
  template: `<button appButton type="button" class="mt-2" [variant]="variant()" [block]="block()">
    Ir
  </button>`,
})
class Host {
  readonly variant = signal<ButtonVariant>('primary');
  readonly block = signal(true);
}

describe('Button', () => {
  async function setup() {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button');
    return { fixture, button };
  }

  it('aplica el estilo primario a ancho completo por defecto', async () => {
    const { button } = await setup();
    expect(button.classList).toContain('gradient-action');
    expect(button.classList).toContain('w-full');
    expect(button.classList).toContain('h-12');
  });

  it('conserva las clases propias del elemento', async () => {
    const { button } = await setup();
    expect(button.classList).toContain('mt-2');
  });

  it('cambia a secundario y sin ancho completo', async () => {
    const { fixture, button } = await setup();
    fixture.componentInstance.variant.set('secondary');
    fixture.componentInstance.block.set(false);
    await fixture.whenStable();

    expect(button.classList).toContain('border-brand');
    expect(button.classList).not.toContain('gradient-action');
    expect(button.classList).not.toContain('w-full');
  });
});
