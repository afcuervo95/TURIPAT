import { TestBed } from '@angular/core/testing';
import { GeolocationService } from './geolocation';

type Success = (position: GeolocationPosition) => void;
type Failure = (error: { code: number }) => void;

const PERMISSION_DENIED = 1;
const TIMEOUT = 3;

function fakePosition(latitude: number, longitude: number): GeolocationPosition {
  return { coords: { latitude, longitude } } as GeolocationPosition;
}

describe('GeolocationService', () => {
  let getCurrentPosition: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    getCurrentPosition = vi.fn();
    vi.stubGlobal('GeolocationPositionError', {
      PERMISSION_DENIED,
      POSITION_UNAVAILABLE: 2,
      TIMEOUT,
    });
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true });
    Object.defineProperty(navigator, 'geolocation', {
      value: { getCurrentPosition },
      configurable: true,
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('usa la posición guardada por el navegador sin pedir una nueva', async () => {
    getCurrentPosition.mockImplementation((ok: Success) => ok(fakePosition(4.81, -75.69)));
    const service = TestBed.inject(GeolocationService);

    const point = await service.locate();

    expect(point).toEqual({ latitude: 4.81, longitude: -75.69 });
    expect(service.status()).toBe('ready');
    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
    expect(getCurrentPosition.mock.calls[0][2]).toMatchObject({ timeout: 0 });
  });

  it('pide una posición nueva si no hay ninguna guardada', async () => {
    getCurrentPosition
      .mockImplementationOnce((_ok: Success, fail: Failure) => fail({ code: TIMEOUT }))
      .mockImplementationOnce((ok: Success) => ok(fakePosition(4.8, -75.7)));
    const service = TestBed.inject(GeolocationService);

    await service.locate();

    expect(getCurrentPosition).toHaveBeenCalledTimes(2);
    expect(service.position()).toEqual({ latitude: 4.8, longitude: -75.7 });
  });

  it('marca el estado como denegado si el usuario rechaza el permiso', async () => {
    getCurrentPosition.mockImplementation((_ok: Success, fail: Failure) =>
      fail({ code: PERMISSION_DENIED }),
    );
    const service = TestBed.inject(GeolocationService);

    expect(await service.locate()).toBeNull();
    expect(service.status()).toBe('denied');
  });

  it('marca timeout si tampoco llega una posición nueva', async () => {
    getCurrentPosition.mockImplementation((_ok: Success, fail: Failure) => fail({ code: TIMEOUT }));
    const service = TestBed.inject(GeolocationService);

    await service.locate();

    expect(service.status()).toBe('timeout');
  });

  it('reutiliza la búsqueda en curso si se llama dos veces', async () => {
    getCurrentPosition.mockImplementation((ok: Success) => ok(fakePosition(1, 2)));
    const service = TestBed.inject(GeolocationService);

    await Promise.all([service.locate(), service.locate()]);

    expect(getCurrentPosition).toHaveBeenCalledTimes(1);
  });
});
