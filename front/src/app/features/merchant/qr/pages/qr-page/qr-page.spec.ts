import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiError } from '@core/models/api.model';
import { MerchantQrPlace } from '../../models/qr.model';
import { QrStore } from '../../services/qr.store';
import { QrPage } from './qr-page';

const place: MerchantQrPlace = {
  id: 'p1',
  name: 'Taller de cerámica La Ceiba',
  shortCode: 'CER-0042',
  qr: { token: 't', active: true },
};

describe('QrPage', () => {
  const placeSignal = signal<MerchantQrPlace | null>(null);
  const previewUrl = signal<string | null>(null);
  const loading = signal(false);
  const error = signal<ApiError | null>(null);
  const downloadingPoster = signal(false);
  const downloadError = signal<ApiError | null>(null);
  const load = vi.fn();
  const downloadPng = vi.fn();
  const downloadPoster = vi.fn();

  const render = async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: QrStore,
          useValue: {
            place: placeSignal,
            previewUrl,
            loading,
            error,
            downloadingPoster,
            downloadError,
            load,
            downloadPng,
            downloadPoster,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(QrPage);
    await fixture.whenStable();
    return { fixture, root: fixture.nativeElement as HTMLElement };
  };

  const apiError = (status: number, message: string): ApiError => ({
    status,
    code: 'ERROR',
    message,
    fieldErrors: {},
  });

  beforeEach(() => {
    placeSignal.set(null);
    previewUrl.set(null);
    loading.set(false);
    error.set(null);
    downloadingPoster.set(false);
    downloadError.set(null);
    load.mockReset();
    downloadPng.mockReset();
    downloadPoster.mockReset();
  });

  it('pide el local y el QR al abrir la página', async () => {
    await render();

    expect(load).toHaveBeenCalledTimes(1);
  });

  it('muestra el título y el subtítulo del mockup', async () => {
    const { root } = await render();

    expect(root.querySelector('h1')?.textContent!.trim()).toBe('Código QR de tu local');
    expect(root.textContent).toContain(
      'Único para tu negocio. Los turistas lo escanean para registrar su visita.',
    );
  });

  it('con datos muestra la tarjeta del QR, «Cómo usarlo» y el cartel', async () => {
    placeSignal.set(place);
    previewUrl.set('blob:qr');
    const { root } = await render();

    expect(root.querySelector('app-qr-card')).not.toBeNull();
    expect(root.querySelector('app-how-to-steps')).not.toBeNull();
    expect(root.querySelector('app-poster-preview')).not.toBeNull();
    expect(root.querySelector('app-qr-card img')?.getAttribute('src')).toBe('blob:qr');
    expect(root.querySelector('app-qr-card')?.textContent).toContain('ID del local: CER-0042');
  });

  it('los botones de la tarjeta llaman al store', async () => {
    placeSignal.set(place);
    previewUrl.set('blob:qr');
    const { root } = await render();
    const [png, poster] = [...root.querySelectorAll<HTMLButtonElement>('app-qr-card button')];

    png.click();
    poster.click();

    expect(downloadPng).toHaveBeenCalledTimes(1);
    expect(downloadPoster).toHaveBeenCalledTimes(1);
  });

  it('mientras carga y sin datos muestra el esqueleto y lo anuncia', async () => {
    loading.set(true);
    const { root } = await render();

    expect(root.querySelector('[role="status"]')?.textContent).toContain('Cargando tu código QR');
    expect(root.querySelector('app-qr-card')).toBeNull();
    expect(root.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it('con un error de red muestra el mensaje y «Reintentar» vuelve a cargar', async () => {
    error.set(apiError(0, 'No hay conexión'));
    const { root } = await render();

    expect(root.querySelector('[role="alert"]')?.textContent).toContain('No hay conexión');
    const retry = [...root.querySelectorAll('button')].find(
      (button) => button.textContent!.trim() === 'Reintentar',
    )!;
    load.mockClear();
    retry.click();

    expect(load).toHaveBeenCalledTimes(1);
  });

  it('sin local registrado (404) manda a «Mi negocio» en vez de reintentar', async () => {
    error.set(apiError(404, 'Todavía no tienes un local registrado'));
    const { root } = await render();

    expect(root.textContent).toContain('Todavía no tienes un local registrado');
    const link = root.querySelector('a[href="/merchant/profile"]');
    expect(link?.textContent!.trim()).toBe('Ir a Mi negocio');
    expect(
      [...root.querySelectorAll('button')].some((b) => b.textContent!.trim() === 'Reintentar'),
    ).toBe(false);
  });

  it('avisa si falla la descarga del cartel sin quitar lo que ya se ve', async () => {
    placeSignal.set(place);
    previewUrl.set('blob:qr');
    downloadError.set(apiError(500, 'Tuvimos un problema'));
    const { root } = await render();

    expect(root.querySelector('[role="alert"]')?.textContent).toContain('Tuvimos un problema');
    expect(root.querySelector('app-qr-card')).not.toBeNull();
  });
});
