import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthStore } from '@core/services/auth.store';
import { LoginPage } from './login-page';

describe('LoginPage', () => {
  const login = vi.fn();
  const logout = vi.fn(() => of(undefined));
  let root: HTMLElement;
  let navigate: ReturnType<typeof vi.spyOn>;

  const setup = async () => {
    TestBed.configureTestingModule({
      imports: [LoginPage],
      providers: [provideRouter([]), { provide: AuthStore, useValue: { login, logout } }],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(LoginPage);
    await fixture.whenStable();
    root = fixture.nativeElement as HTMLElement;
    return fixture;
  };

  const type = (id: string, value: string) => {
    const input = root.querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };

  const submit = async (fixture: Awaited<ReturnType<typeof setup>>) => {
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  };

  beforeEach(() => {
    login.mockReset();
    logout.mockClear();
  });

  it('no envía y avisa qué falta cuando el formulario está vacío', async () => {
    const fixture = await setup();
    await submit(fixture);

    expect(login).not.toHaveBeenCalled();
    expect(root.textContent).toContain('Escribe tu correo');
    expect(root.textContent).toContain('Escribe tu contraseña');
    expect(root.querySelector('#login-email')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('inicia sesión y entra al panel', async () => {
    login.mockReturnValue(of({ id: '1', role: 'merchant' }));
    const fixture = await setup();
    type('login-email', ' ceiba@correo.co ');
    type('login-password', 'clave1234');
    await submit(fixture);

    expect(login).toHaveBeenCalledWith({ email: 'ceiba@correo.co', password: 'clave1234' });
    expect(navigate).toHaveBeenCalledWith('/merchant/dashboard');
  });

  it('no deja entrar a una cuenta que no es de comercio y cierra su sesión', async () => {
    login.mockReturnValue(of({ id: '2', role: 'tourist' }));
    const fixture = await setup();
    type('login-email', 'camila@correo.co');
    type('login-password', 'clave1234');
    await submit(fixture);
    fixture.detectChanges();

    expect(logout).toHaveBeenCalledOnce();
    expect(navigate).not.toHaveBeenCalled();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('no es de un comercio');
  });

  it('muestra un mensaje claro si las credenciales no coinciden', async () => {
    login.mockReturnValue(throwError(() => ({ status: 401, message: 'Credenciales inválidas' })));
    const fixture = await setup();
    type('login-email', 'ceiba@correo.co');
    type('login-password', 'incorrecta1');
    await submit(fixture);
    fixture.detectChanges();

    expect(root.querySelector('[role="alert"]')?.textContent).toContain('no coinciden');
    expect(navigate).not.toHaveBeenCalled();
  });
});
