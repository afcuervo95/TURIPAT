import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthStore } from '@core/services/auth.store';
import { RegisterPage } from './register-page';

describe('RegisterPage', () => {
  const registerMerchant = vi.fn();
  let root: HTMLElement;
  let navigate: ReturnType<typeof vi.spyOn>;

  const setup = async () => {
    TestBed.configureTestingModule({
      imports: [RegisterPage],
      providers: [provideRouter([]), { provide: AuthStore, useValue: { registerMerchant } }],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(RegisterPage);
    await fixture.whenStable();
    root = fixture.nativeElement as HTMLElement;
    return fixture;
  };

  const type = (id: string, value: string) => {
    const input = root.querySelector<HTMLInputElement>(`#${id}`)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };

  const accept = () => root.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click();

  const fillValid = (digit = '8') => {
    type('reg-name', ' Taller de cerámica La Ceiba ');
    type('reg-address', 'Calle 20 #7-45, Pereira');
    type('reg-email', 'laceiba@correo.com');
    type('reg-password', 'clave1234');
    type('reg-nit', '900123456');
    type('reg-digit', digit);
    accept();
  };

  const submit = async (fixture: Awaited<ReturnType<typeof setup>>) => {
    root.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(() => registerMerchant.mockReset());

  it('no envía y avisa qué falta cuando el formulario está vacío', async () => {
    const fixture = await setup();
    await submit(fixture);

    expect(registerMerchant).not.toHaveBeenCalled();
    for (const text of [
      'Escribe el nombre',
      'Escribe tu correo',
      'Escribe el NIT',
      'Acepta el tratamiento',
    ]) {
      expect(root.textContent).toContain(text);
    }
  });

  it('confirma en vivo el dígito correcto y avisa cuando no corresponde', async () => {
    const fixture = await setup();
    type('reg-nit', '900123456');
    type('reg-digit', '8');
    fixture.detectChanges();
    expect(root.textContent).toContain('El dígito de verificación es correcto.');

    type('reg-digit', '7');
    fixture.detectChanges();
    expect(root.textContent).toContain('no corresponde al NIT');
    expect(root.querySelector('#reg-digit')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('no envía con un dígito de verificación equivocado', async () => {
    const fixture = await setup();
    fillValid('7');
    await submit(fixture);

    expect(registerMerchant).not.toHaveBeenCalled();
  });

  it('registra el comercio con los datos del contrato y entra al panel', async () => {
    registerMerchant.mockReturnValue(of({ id: '1' }));
    const fixture = await setup();
    fillValid();
    await submit(fixture);

    expect(registerMerchant).toHaveBeenCalledWith({
      legalName: 'Taller de cerámica La Ceiba',
      nit: { number: '900123456', checkDigit: 8 },
      contactEmail: 'laceiba@correo.com',
      email: 'laceiba@correo.com',
      password: 'clave1234',
    });
    expect(navigate).toHaveBeenCalledWith('/merchant/dashboard');
  });

  it('muestra el aviso del servidor si el correo o el NIT ya existen', async () => {
    registerMerchant.mockReturnValue(
      throwError(() => ({ status: 409, message: 'Ya existe una cuenta con ese correo' })),
    );
    const fixture = await setup();
    fillValid();
    await submit(fixture);

    expect(root.querySelector('[role="alert"]')?.textContent).toContain('Ya existe una cuenta');
    expect(navigate).not.toHaveBeenCalled();
  });
});
