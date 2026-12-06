import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Account } from '@core/models/auth.model';
import { AuthStore } from '@core/services/auth.store';
import { ConfirmService } from '@core/services/confirm';
import { ProfilePage } from './profile-page';

describe('ProfilePage', () => {
  const account = signal<Account | null>(null);
  const logout = vi.fn(() => of(undefined));
  let root: HTMLElement;

  const setup = async () => {
    TestBed.configureTestingModule({
      imports: [ProfilePage],
      providers: [provideRouter([]), { provide: AuthStore, useValue: { account, logout } }],
    });
    const fixture = TestBed.createComponent(ProfilePage);
    await fixture.whenStable();
    root = fixture.nativeElement as HTMLElement;
    return fixture;
  };

  beforeEach(() => {
    account.set(null);
    logout.mockClear();
  });

  it('sin sesión invita a crear una cuenta o iniciar sesión', async () => {
    await setup();
    const hrefs = [...root.querySelectorAll('a')].map((a) => a.getAttribute('href'));

    expect(root.textContent).toContain('Estás explorando como visitante');
    expect(hrefs).toEqual(['/sign-up', '/sign-in']);
    expect(root.querySelector('button')).toBeNull();
  });

  it('con sesión muestra la inicial, el nombre, el correo y el tipo de cuenta', async () => {
    account.set({
      id: '2',
      email: 'camila@correo.com',
      name: 'camila',
      role: 'tourist',
      status: 'active',
      emailVerified: false,
    });
    await setup();

    expect(root.textContent).toContain('Tu cuenta de TURIPAT');
    expect(root.querySelector('[aria-hidden="true"]')?.textContent?.trim()).toBe('C');
    expect(root.textContent).toContain('camila@correo.com');
    expect(root.querySelector('app-badge')?.textContent?.trim()).toBe('Turista');
  });

  const signIn = () =>
    account.set({
      id: '2',
      email: 'camila@correo.com',
      name: 'Camila',
      role: 'tourist',
      status: 'active',
      emailVerified: false,
    });
  const clickLogout = () =>
    [...root.querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Cerrar sesión'))!
      .click();

  it('cerrar sesión pide confirmación y, al confirmar, llama al store y vuelve a visitante', async () => {
    signIn();
    const fixture = await setup();
    const confirm = TestBed.inject(ConfirmService);

    clickLogout();
    expect(confirm.request()?.title).toBe('¿Cerrar sesión?');
    expect(logout).not.toHaveBeenCalled();

    confirm.resolve(true);
    await Promise.resolve();
    account.set(null);
    fixture.detectChanges();

    expect(logout).toHaveBeenCalledOnce();
    expect(root.textContent).toContain('Estás explorando como visitante');
  });

  it('si se cancela la confirmación, la sesión sigue abierta', async () => {
    signIn();
    await setup();

    clickLogout();
    TestBed.inject(ConfirmService).resolve(false);
    await Promise.resolve();

    expect(logout).not.toHaveBeenCalled();
    expect(root.textContent).toContain('camila@correo.com');
  });
});
