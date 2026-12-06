import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthStore } from '@core/services/auth.store';
import { ConfirmService } from '@core/services/confirm';
import { MerchantNavItem } from '../merchant-nav';
import { MerchantSidebar, SIDEBAR_COLLAPSED_KEY } from './merchant-sidebar';

@Component({ template: '' })
class Blank {}

const ITEMS: readonly MerchantNavItem[] = [
  { label: 'Resumen', shortLabel: 'Resumen', route: '/merchant/dashboard', icon: 'home' },
  { label: 'Mi negocio', shortLabel: 'Negocio', route: '/merchant/profile', icon: 'store' },
];

describe('MerchantSidebar', () => {
  const logout = vi.fn(() => of(undefined));
  let root: HTMLElement;

  const setup = async () => {
    TestBed.configureTestingModule({
      imports: [MerchantSidebar],
      providers: [
        provideRouter([
          { path: 'merchant/dashboard', component: Blank },
          { path: 'merchant/profile', component: Blank },
        ]),
        {
          provide: AuthStore,
          useValue: {
            account: signal({ name: 'La Ceiba', email: 'laceiba@correo.com' }),
            logout,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(MerchantSidebar);
    fixture.componentRef.setInput('items', ITEMS);
    await fixture.whenStable();
    root = fixture.nativeElement as HTMLElement;
    return fixture;
  };

  const aside = () => root.querySelector('aside')!;
  const toggle = () => root.querySelector<HTMLButtonElement>('button[aria-expanded]')!;

  beforeEach(() => {
    localStorage.clear();
    logout.mockClear();
  });

  it('arma el menú con los módulos de la configuración y los datos de la cuenta', async () => {
    await setup();
    const links = [...root.querySelectorAll<HTMLAnchorElement>('nav a')];

    expect(links.map((a) => a.getAttribute('aria-label'))).toEqual(['Resumen', 'Mi negocio']);
    expect(links[0]?.getAttribute('href')).toBe('/merchant/dashboard');
    expect(root.textContent).toContain('La Ceiba');
    expect(root.textContent).toContain('laceiba@correo.com');
  });

  it('marca el módulo de la página actual', async () => {
    const fixture = await setup();
    await TestBed.inject(Router).navigateByUrl('/merchant/dashboard');
    fixture.detectChanges();

    const [resumen, negocio] = [...root.querySelectorAll('nav a')];
    expect(resumen?.getAttribute('aria-current')).toBe('page');
    expect(negocio?.getAttribute('aria-current')).toBeNull();
  });

  it('se colapsa con el botón y recuerda la elección', async () => {
    const fixture = await setup();
    expect(aside().hasAttribute('data-full')).toBe(true);
    expect(toggle().getAttribute('aria-label')).toBe('Contraer menú');

    toggle().click();
    fixture.detectChanges();

    expect(aside().hasAttribute('data-full')).toBe(false);
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
    expect(toggle().getAttribute('aria-label')).toBe('Expandir menú');
    expect(localStorage.getItem(SIDEBAR_COLLAPSED_KEY)).toBe('1');
  });

  it('arranca colapsado si así quedó la última vez', async () => {
    localStorage.setItem(SIDEBAR_COLLAPSED_KEY, '1');
    await setup();

    expect(aside().hasAttribute('data-full')).toBe(false);
  });

  it('pide confirmación desde «Cerrar sesión» y desde «Salir» del riel, y cierra al confirmar', async () => {
    await setup();
    const confirm = TestBed.inject(ConfirmService);
    const buttons = [...root.querySelectorAll('button')];

    for (const label of ['Cerrar sesión', 'Salir']) {
      buttons.find((b) => b.textContent?.includes(label))!.click();
      expect(confirm.request()?.title).toBe('¿Cerrar sesión?');
      confirm.resolve(true);
      await Promise.resolve();
    }

    expect(logout).toHaveBeenCalledTimes(2);
  });

  it('no cierra la sesión si se cancela la confirmación', async () => {
    await setup();
    const confirm = TestBed.inject(ConfirmService);

    [...root.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Cerrar sesión'))!
      .click();
    confirm.resolve(false);
    await Promise.resolve();

    expect(logout).not.toHaveBeenCalled();
  });
});
