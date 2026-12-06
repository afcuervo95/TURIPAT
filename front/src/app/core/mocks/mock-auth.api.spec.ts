import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { ApiError } from '../models/api.model';
import { MOCK_DELAY_MS, MOCK_MERCHANT, MockAuthApi } from './mock-auth.api';

const newMerchant = {
  legalName: 'Taller Nuevo',
  nit: { number: '900123456', checkDigit: 8 },
  phone: '3001234567',
  contactEmail: 'nuevo@correo.co',
  email: 'nuevo@correo.co',
  password: 'clave1234',
};

describe('MockAuthApi', () => {
  let api: MockAuthApi;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [MockAuthApi, { provide: MOCK_DELAY_MS, useValue: 0 }],
    });
    api = TestBed.inject(MockAuthApi);
  });

  const error = async (promise: Promise<unknown>) =>
    (await promise.catch((e: ApiError) => e)) as ApiError;

  it('ingresa con el comercio de prueba y no expone la contraseña', async () => {
    const result = await firstValueFrom(api.login(MOCK_MERCHANT));

    expect(result.account).toMatchObject({ email: MOCK_MERCHANT.email, role: 'merchant' });
    expect(result.account).not.toHaveProperty('password');
    expect(result.accessToken).toBeTruthy();
  });

  it('responde 401 con credenciales incorrectas', async () => {
    const failure = await error(
      firstValueFrom(api.login({ ...MOCK_MERCHANT, password: 'otra-clave1' })),
    );

    expect(failure).toMatchObject({ status: 401, message: 'Credenciales inválidas' });
  });

  it('registra un comercio, que luego puede ingresar, y rechaza correo o NIT repetidos', async () => {
    const account = await firstValueFrom(api.registerMerchant(newMerchant));
    expect(account).toMatchObject({ name: 'Taller Nuevo', status: 'pendingVerification' });

    const login = await firstValueFrom(
      api.login({ email: 'nuevo@correo.co', password: 'clave1234' }),
    );
    expect(login.account.id).toBe(account.id);

    const sameEmail = await error(firstValueFrom(api.registerMerchant(newMerchant)));
    expect(sameEmail.status).toBe(409);
    const sameNit = await error(
      firstValueFrom(api.registerMerchant({ ...newMerchant, email: 'otro@correo.co' })),
    );
    expect(sameNit.message).toContain('NIT');
  });

  it('registra a un turista, que luego ingresa y consulta su perfil', async () => {
    const tourist = { name: 'Camila', email: 'camila@correo.co', password: 'clave1234' };
    const account = await firstValueFrom(api.registerTourist(tourist));
    expect(account).toMatchObject({ name: 'Camila', role: 'tourist', status: 'active' });

    const login = await firstValueFrom(api.login(tourist));
    localStorage.setItem('turipat.refreshToken', login.refreshToken);
    expect(await firstValueFrom(api.me())).toMatchObject({ id: account.id, role: 'tourist' });

    expect((await error(firstValueFrom(api.registerTourist(tourist)))).status).toBe(409);
  });

  it('responde 401 en el perfil si no hay sesión', async () => {
    expect((await error(firstValueFrom(api.me()))).status).toBe(401);
  });

  it('renueva solo los refresh tokens que emitió', async () => {
    const { refreshToken } = await firstValueFrom(api.login(MOCK_MERCHANT));

    expect((await firstValueFrom(api.refresh(refreshToken))).accessToken).toBeTruthy();
    expect((await error(firstValueFrom(api.refresh('token-inventado')))).status).toBe(401);
  });
});
