import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { MOCK_ADMIN, MOCK_DELAY_MS, MOCK_MERCHANT, MockAuthApi } from '@core/mocks/mock-auth.api';
import { AuthApi } from '@core/services/auth.api';
import { AdminLoginPage } from './admin-login-page';

const settle = async (fixture: ComponentFixture<AdminLoginPage>) => {
  for (let i = 0; i < 4; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await fixture.whenStable();
    fixture.detectChanges();
  }
};

describe('AdminLoginPage', () => {
  let fixture: ComponentFixture<AdminLoginPage>;
  let navigate: { mock: { calls: unknown[][] } };

  beforeEach(async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [AdminLoginPage],
      providers: [
        provideRouter([]),
        { provide: MOCK_DELAY_MS, useValue: 0 },
        { provide: AuthApi, useClass: MockAuthApi },
      ],
    });
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(AdminLoginPage);
    await settle(fixture);
  });

  const signIn = async (email: string, password: string) => {
    const host = fixture.nativeElement as HTMLElement;
    for (const [id, value] of [
      ['admin-email', email],
      ['admin-password', password],
    ] as const) {
      const input = host.querySelector(`#${id}`) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    host.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle(fixture);
  };

  it('el administrador entra al panel', async () => {
    await signIn(MOCK_ADMIN.email, MOCK_ADMIN.password);

    expect(navigate).toHaveBeenCalledWith('/admin');
  });

  it('una cuenta que no es de admin no entra y se explica', async () => {
    await signIn(MOCK_MERCHANT.email, MOCK_MERCHANT.password);

    expect(navigate).not.toHaveBeenCalledWith('/admin');
    expect(fixture.nativeElement.textContent).toContain('no es de administración');
  });

  it('credenciales inválidas muestran el aviso', async () => {
    await signIn(MOCK_ADMIN.email, 'otra-clave1');

    expect(fixture.nativeElement.textContent).toContain('no coinciden');
  });
});
