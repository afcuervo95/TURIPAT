import { TestBed } from '@angular/core/testing';
import { ConfirmDialog } from './confirm-dialog';

describe('ConfirmDialog', () => {
  let root: HTMLElement;
  const confirmed = vi.fn();
  const cancelled = vi.fn();

  const setup = async (inputs: Record<string, unknown> = {}) => {
    const fixture = TestBed.createComponent(ConfirmDialog);
    fixture.componentRef.setInput('title', '¿Cerrar sesión?');
    for (const [key, value] of Object.entries(inputs)) fixture.componentRef.setInput(key, value);
    fixture.componentInstance.confirmed.subscribe(confirmed);
    fixture.componentInstance.cancelled.subscribe(cancelled);
    await fixture.whenStable();
    root = fixture.nativeElement as HTMLElement;
    // Los temporizadores falsos van después de estabilizar: `whenStable` los necesita reales.
    vi.useFakeTimers();
    return fixture;
  };

  const button = (label: string) =>
    [...root.querySelectorAll('button')].find((b) => b.textContent?.includes(label))!;

  beforeEach(() => {
    confirmed.mockClear();
    cancelled.mockClear();
  });
  afterEach(() => vi.useRealTimers());

  it('se abre al crearse con título, mensaje y etiquetas', async () => {
    await setup({
      message: 'Vas a salir.',
      confirmLabel: 'Cerrar sesión',
      cancelLabel: 'Cancelar',
    });
    const dialog = root.querySelector('dialog')!;

    expect(dialog.hasAttribute('open')).toBe(true);
    expect(root.querySelector('h2')?.textContent).toContain('¿Cerrar sesión?');
    expect(root.textContent).toContain('Vas a salir.');
    expect(button('Cancelar')).toBeTruthy();
    expect(button('Cerrar sesión')).toBeTruthy();
    expect(dialog.getAttribute('aria-labelledby')).toBe(root.querySelector('h2')!.id);
  });

  it('confirmar emite «confirmed» tras la animación de salida', async () => {
    const fixture = await setup({ confirmLabel: 'Cerrar sesión' });

    button('Cerrar sesión').click();
    fixture.detectChanges();
    expect(root.querySelector('dialog')!.classList.contains('closing')).toBe(true);
    expect(confirmed).not.toHaveBeenCalled();

    vi.advanceTimersByTime(200);
    expect(confirmed).toHaveBeenCalledOnce();
    expect(cancelled).not.toHaveBeenCalled();
  });

  it('cancelar emite «cancelled»', async () => {
    await setup();

    button('Cancelar').click();
    vi.advanceTimersByTime(200);

    expect(cancelled).toHaveBeenCalledOnce();
    expect(confirmed).not.toHaveBeenCalled();
  });

  it('Escape y el clic en el fondo cancelan, y solo una vez', async () => {
    await setup();
    const dialog = root.querySelector('dialog')!;

    const escape = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(escape);
    expect(escape.defaultPrevented).toBe(true);
    dialog.click(); // clic sobre el propio <dialog> = fondo
    vi.advanceTimersByTime(200);

    expect(cancelled).toHaveBeenCalledOnce();
  });

  it('un clic dentro de la tarjeta no cierra', async () => {
    await setup();

    root.querySelector('h2')!.click();
    vi.advanceTimersByTime(200);

    expect(cancelled).not.toHaveBeenCalled();
  });

  it('el tono «danger» pinta el botón de confirmar de rojo', async () => {
    await setup({ tone: 'danger', confirmLabel: 'Eliminar' });

    expect(button('Eliminar').className).toContain('bg-danger');
  });
});
