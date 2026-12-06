import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthStore } from '@core/services/auth.store';
import { SignUpPage } from './sign-up-page';

describe('SignUpPage', () => {
  const registerTourist = vi.fn();
  let root: HTMLElement;
  let navigate: ReturnType<typeof vi.spyOn>;

  const setup = async () => {
    TestBed.configureTestingModule({
      imports: [SignUpPage],
      providers: [provideRouter([]), { provide: AuthStore, useValue: { registerTourist } }],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(SignUpPage);
    await fixture.whenStable();
    root = fixture.nativeElement as HTMLElement;
    return fixture;
  };

  const type = (id: string, value: string) => {
    const input = root.querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };

  const fillValid = () => {
    type('signup-name', ' Camila ');
    type('signup-email', ' camila@correo.com ');
    type('signup-password', 'clave1234');
  };

  const submit = async (fixture: Awaited<ReturnType<typeof setup>>) => {
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(() => registerTourist.mockReset());

  it('no envía y avisa qué falta cuando el formulario está vacío', async () => {
    const fixture = await setup();
    await submit(fixture);

    expect(registerTourist).not.toHaveBeenCalled();
    for (const text of ['Escribe tu nombre', 'Escribe tu correo', 'Escribe una contraseña']) {
      expect(root.textContent).toContain(text);
    }
  });

  it('exige la contraseña del back: 8 caracteres con letra y número', async () => {
    const fixture = await setup();
    type('signup-name', 'Camila');
    type('signup-email', 'camila@correo.com');
    type('signup-password', 'corta');
    await submit(fixture);

    expect(registerTourist).not.toHaveBeenCalled();
    expect(root.textContent).toContain('al menos 8 caracteres');
  });

  it('crea la cuenta con los datos recortados y entra al inicio del turista', async () => {
    registerTourist.mockReturnValue(of({ id: '2', role: 'tourist' }));
    const fixture = await setup();
    fillValid();
    await submit(fixture);

    expect(registerTourist).toHaveBeenCalledWith({
      name: 'Camila',
      email: 'camila@correo.com',
      password: 'clave1234',
    });
    expect(navigate).toHaveBeenCalledWith('/explore');
  });

  it('muestra el aviso del servidor si el correo ya existe', async () => {
    registerTourist.mockReturnValue(
      throwError(() => ({ status: 409, message: 'Ya existe una cuenta con ese correo' })),
    );
    const fixture = await setup();
    fillValid();
    await submit(fixture);

    expect(root.querySelector('[role="alert"]')?.textContent).toContain('Ya existe una cuenta');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('ofrece ir a iniciar sesión si ya tiene cuenta', async () => {
    await setup();
    const link = [...root.querySelectorAll('a')].find((a) =>
      a.textContent?.includes('Inicia sesión'),
    );

    expect(link?.getAttribute('href')).toBe('/sign-in');
    expect(root.textContent).not.toContain('Google');
  });
});
