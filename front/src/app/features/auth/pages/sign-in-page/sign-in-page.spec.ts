import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthStore } from '@core/services/auth.store';
import { SignInPage } from './sign-in-page';

describe('SignInPage', () => {
  const login = vi.fn();
  const logout = vi.fn(() => of(undefined));
  let root: HTMLElement;
  let navigate: ReturnType<typeof vi.spyOn>;

  const setup = async () => {
    TestBed.configureTestingModule({
      imports: [SignInPage],
      providers: [provideRouter([]), { provide: AuthStore, useValue: { login, logout } }],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(SignInPage);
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
    fixture.detectChanges();
  };

  const fill = () => {
    type('signin-email', ' camila@correo.com ');
    type('signin-password', 'clave1234');
  };

  beforeEach(() => {
    login.mockReset();
    logout.mockClear();
  });

  it('muestra el título y el enlace para crear una cuenta', async () => {
    await setup();
    const link = [...root.querySelectorAll('a')].find((a) => a.textContent?.includes('Crea una'));

    expect(root.querySelector('h1')?.textContent).toBe('Inicia sesión');
    expect(link?.getAttribute('href')).toBe('/sign-up');
  });

  it('no envía y avisa qué falta cuando el formulario está vacío', async () => {
    const fixture = await setup();
    await submit(fixture);

    expect(login).not.toHaveBeenCalled();
    expect(root.textContent).toContain('Escribe tu correo');
    expect(root.textContent).toContain('Escribe tu contraseña');
  });

  it('inicia sesión con el correo recortado y entra al inicio del turista', async () => {
    login.mockReturnValue(of({ id: '2', role: 'tourist' }));
    const fixture = await setup();
    fill();
    await submit(fixture);

    expect(login).toHaveBeenCalledWith({ email: 'camila@correo.com', password: 'clave1234' });
    expect(navigate).toHaveBeenCalledWith('/explore');
  });

  it('no deja entrar a una cuenta que no es de turista y cierra su sesión sin navegar', async () => {
    login.mockReturnValue(of({ id: '1', role: 'merchant' }));
    const fixture = await setup();
    fill();
    await submit(fixture);

    expect(logout).toHaveBeenCalledWith(null);
    expect(navigate).not.toHaveBeenCalled();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('no es de turista');
  });

  it('muestra un mensaje claro si las credenciales no coinciden', async () => {
    login.mockReturnValue(throwError(() => ({ status: 401, message: 'Credenciales inválidas' })));
    const fixture = await setup();
    fill();
    await submit(fixture);

    expect(root.querySelector('[role="alert"]')?.textContent).toContain('no coinciden');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('muestra el aviso del back cuando la cuenta está bloqueada (429)', async () => {
    login.mockReturnValue(
      throwError(() => ({
        status: 429,
        message: 'Demasiados intentos fallidos. Vuelve en 15 minutos.',
      })),
    );
    const fixture = await setup();
    fill();
    await submit(fixture);

    expect(root.querySelector('[role="alert"]')?.textContent).toContain('Demasiados intentos');
  });
});
