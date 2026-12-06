import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthStore } from '@core/services/auth.store';
import { ConfirmService } from '@core/services/confirm';
import { MerchantMobileNav } from './merchant-mobile-nav';

describe('MerchantMobileNav', () => {
  const logout = vi.fn(() => of(undefined));
  let root: HTMLElement;

  const setup = async () => {
    TestBed.configureTestingModule({
      imports: [MerchantMobileNav],
      providers: [
        provideRouter([]),
        {
          provide: AuthStore,
          useValue: {
            account: signal({ name: 'La Ceiba', email: 'laceiba@correo.com' }),
            logout,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(MerchantMobileNav);
    fixture.componentRef.setInput('items', [
      { label: 'Resumen', shortLabel: 'Resumen', route: '/merchant/dashboard', icon: 'home' },
    ]);
    await fixture.whenStable();
    root = fixture.nativeElement as HTMLElement;
    return fixture;
  };

  beforeEach(() => logout.mockClear());

  it('muestra la marca y una pestaña por módulo', async () => {
    await setup();

    expect(root.querySelector('header')?.textContent).toContain('Panel de comercio');
    expect(root.querySelector('nav a')?.textContent).toContain('Resumen');
  });

  it('abre el menú de la cuenta, cierra la sesión y se cierra con Escape', async () => {
    const fixture = await setup();
    const menu = root.querySelector<HTMLButtonElement>('button[aria-label="Menú de la cuenta"]')!;
    expect(root.textContent).not.toContain('laceiba@correo.com');

    menu.click();
    fixture.detectChanges();
    expect(root.textContent).toContain('laceiba@correo.com');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(root.textContent).not.toContain('laceiba@correo.com');

    menu.click();
    fixture.detectChanges();
    [...root.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Cerrar sesión'))!
      .click();
    fixture.detectChanges();
    // El menú se cierra y la sesión solo se cierra cuando se confirma.
    expect(root.textContent).not.toContain('laceiba@correo.com');
    expect(logout).not.toHaveBeenCalled();

    const confirm = TestBed.inject(ConfirmService);
    expect(confirm.request()?.title).toBe('¿Cerrar sesión?');
    confirm.resolve(true);
    await Promise.resolve();
    expect(logout).toHaveBeenCalledOnce();
  });

  it('no cierra la sesión si se cancela la confirmación', async () => {
    const fixture = await setup();
    root.querySelector<HTMLButtonElement>('button[aria-label="Menú de la cuenta"]')!.click();
    fixture.detectChanges();
    [...root.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Cerrar sesión'))!
      .click();

    TestBed.inject(ConfirmService).resolve(false);
    await Promise.resolve();

    expect(logout).not.toHaveBeenCalled();
  });
});
