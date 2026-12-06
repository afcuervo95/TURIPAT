import { TestBed } from '@angular/core/testing';
import { MOCK_DELAY_MS, MOCK_MERCHANT } from '@core/mocks/mock-auth.api';
import { ApiError } from '@core/models/api.model';
import { AuthStore } from '@core/services/auth.store';
import { Observable, firstValueFrom } from 'rxjs';
import { MockQrApi } from './mock-qr.api';

describe('MockQrApi', () => {
  const setup = (email: string) => {
    TestBed.configureTestingModule({
      providers: [
        MockQrApi,
        { provide: MOCK_DELAY_MS, useValue: 0 },
        { provide: AuthStore, useValue: { account: () => ({ id: 'm1', email, name: 'X' }) } },
      ],
    });
    return TestBed.inject(MockQrApi);
  };

  it('el comercio de prueba «La Ceiba» ve el local del mockup M05', async () => {
    const place = await firstValueFrom(setup(MOCK_MERCHANT.email).getPlace());

    expect(place.name).toBe('Taller de cerámica La Ceiba');
    expect(place.shortCode).toBe('CER-0042');
    expect(place.qr?.active).toBe(true);
  });

  it('entrega un QR en imagen y un cartel en PDF', async () => {
    const api = setup(MOCK_MERCHANT.email);

    const png = await firstValueFrom(api.getPng());
    const poster = await firstValueFrom(api.getPoster());

    expect(png.type).toBe('image/svg+xml');
    expect(png.size).toBeGreaterThan(0);
    expect(poster.type).toBe('application/pdf');
    expect(await poster.text()).toMatch(/^%PDF/);
  });

  it('cualquier otro comercio recibe el mismo 404 que el back sin local registrado', async () => {
    const api = setup('nuevo@correo.com');

    const calls: Observable<unknown>[] = [api.getPlace(), api.getPng(), api.getPoster()];
    for (const call of calls) {
      const error = (await firstValueFrom(call).catch((e: ApiError) => e)) as ApiError;
      expect(error.status).toBe(404);
      expect(error.message).toBe('Todavía no tienes un local registrado');
    }
  });
});
