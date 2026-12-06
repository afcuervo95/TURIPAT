import { TestBed } from '@angular/core/testing';
import { ApiError } from '@core/models/api.model';
import { AuthStore } from '@core/services/auth.store';
import { Observable, Subject, of, throwError } from 'rxjs';
import { MerchantQrPlace } from '../models/qr.model';
import { QrApi } from './qr.api';
import { QrStore } from './qr.store';

const place = (overrides: Partial<MerchantQrPlace> = {}): MerchantQrPlace => ({
  id: 'p1',
  name: 'Taller de cerámica La Ceiba',
  shortCode: 'CER-0042',
  qr: { token: 't1', active: true },
  ...overrides,
});

const apiError: ApiError = { status: 0, code: 'OFFLINE', message: 'Sin conexión', fieldErrors: {} };
const png = new Blob(['png'], { type: 'image/png' });
const pdf = new Blob(['pdf'], { type: 'application/pdf' });

describe('QrStore', () => {
  let store: QrStore;
  let accountId: string | null;
  let nextPlace: () => Observable<MerchantQrPlace>;
  let nextPoster: () => Observable<Blob>;
  const getPng = vi.fn<() => Observable<Blob>>();
  let urlCounter: number;
  /** Nombres de los archivos que la pantalla mandó guardar (el `saveBlob` real hace clic en un enlace). */
  let saved: string[];

  beforeEach(() => {
    accountId = 'a1';
    nextPlace = () => of(place());
    nextPoster = () => of(pdf);
    getPng.mockReset().mockImplementation(() => of(png));
    urlCounter = 0;
    saved = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push(this.download);
    });
    vi.spyOn(URL, 'createObjectURL').mockImplementation(() => `blob:qr-${++urlCounter}`);
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);

    TestBed.configureTestingModule({
      providers: [
        {
          provide: QrApi,
          useValue: { getPlace: () => nextPlace(), getPng, getPoster: () => nextPoster() },
        },
        { provide: AuthStore, useValue: { account: () => (accountId ? { id: accountId } : null) } },
      ],
    });
    store = TestBed.inject(QrStore);
  });

  afterEach(() => vi.restoreAllMocks());

  it('empieza vacío y sin cargar', () => {
    expect(store.place()).toBeNull();
    expect(store.previewUrl()).toBeNull();
    expect(store.loading()).toBe(false);
    expect(store.error()).toBeNull();
    expect(store.downloadingPoster()).toBe(false);
  });

  it('carga el local y el PNG, y deja una URL de vista previa', () => {
    store.load();

    expect(store.place()?.shortCode).toBe('CER-0042');
    expect(store.previewUrl()).toBe('blob:qr-1');
    expect(store.loading()).toBe(false);
  });

  it('marca «cargando» mientras espera la respuesta', () => {
    const pending = new Subject<MerchantQrPlace>();
    nextPlace = () => pending;

    store.load();
    expect(store.loading()).toBe(true);

    pending.next(place());
    pending.complete();
    expect(store.loading()).toBe(false);
  });

  it('un local sin QR se muestra, pero no pide el PNG ni arma vista previa', () => {
    nextPlace = () => of(place({ qr: null }));

    store.load();

    expect(store.place()).not.toBeNull();
    expect(getPng).not.toHaveBeenCalled();
    expect(store.previewUrl()).toBeNull();
  });

  it('guarda el error del back y «Reintentar» lo limpia al volver a cargar', () => {
    nextPlace = () => throwError(() => apiError);
    store.load();
    expect(store.error()).toEqual(apiError);
    expect(store.place()).toBeNull();

    nextPlace = () => of(place());
    store.load();
    expect(store.error()).toBeNull();
    expect(store.place()).not.toBeNull();
  });

  it('al recargar libera la URL temporal anterior', () => {
    store.load();
    store.load();

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:qr-1');
    expect(store.previewUrl()).toBe('blob:qr-2');
  });

  it('al recargar con la misma cuenta conserva lo último que mostró', () => {
    store.load();
    nextPlace = () => new Subject<MerchantQrPlace>();

    store.load();

    expect(store.place()?.name).toBe('Taller de cerámica La Ceiba');
    expect(store.previewUrl()).toBe('blob:qr-1');
    expect(store.loading()).toBe(true);
  });

  it('si cambió la cuenta descarta el local y el QR de la anterior', () => {
    store.load();
    accountId = 'a2';
    nextPlace = () => new Subject<MerchantQrPlace>();

    store.load();

    expect(store.place()).toBeNull();
    expect(store.previewUrl()).toBeNull();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:qr-1');
  });

  it('descarga el PNG que ya tiene, sin volver a pedirlo', () => {
    store.load();
    getPng.mockClear();

    store.downloadPng();

    expect(saved).toEqual(['qr-CER-0042.png']);
    expect(getPng).not.toHaveBeenCalled();
  });

  it('no descarga el PNG si todavía no cargó', () => {
    store.downloadPng();

    expect(saved).toEqual([]);
  });

  it('descarga el cartel PDF y lo guarda con el ID del local', () => {
    store.load();

    store.downloadPoster();

    expect(saved).toEqual(['cartel-CER-0042.pdf']);
    expect(store.downloadingPoster()).toBe(false);
    expect(store.downloadError()).toBeNull();
  });

  it('mientras baja el cartel ignora un segundo toque', () => {
    store.load();
    const pending = new Subject<Blob>();
    const poster = vi.fn(() => pending);
    nextPoster = poster;

    store.downloadPoster();
    store.downloadPoster();

    expect(store.downloadingPoster()).toBe(true);
    expect(poster).toHaveBeenCalledTimes(1);
    pending.next(pdf);
    pending.complete();
    expect(store.downloadingPoster()).toBe(false);
  });

  it('si falla el cartel guarda el error y deja lo que ya se veía', () => {
    store.load();
    nextPoster = () => throwError(() => apiError);

    store.downloadPoster();

    expect(store.downloadError()).toEqual(apiError);
    expect(saved).toEqual([]);
    expect(store.downloadingPoster()).toBe(false);
    expect(store.place()).not.toBeNull();
  });

  it('no pide el cartel si todavía no hay local', () => {
    const poster = vi.fn(() => of(pdf));
    nextPoster = poster;

    store.downloadPoster();

    expect(poster).not.toHaveBeenCalled();
  });
});
