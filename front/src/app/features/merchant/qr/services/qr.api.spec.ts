import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '@core/config/api.config';
import { MerchantQrPlace } from '../models/qr.model';
import { QrApi } from './qr.api';

const API = 'http://api.test/api/v1';

const place: MerchantQrPlace = {
  id: 'p1',
  name: 'Taller de cerámica La Ceiba',
  shortCode: 'CER-0042',
  qr: { token: 'abc', active: true },
};

describe('QrApi', () => {
  let api: QrApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: API },
      ],
    });
    api = TestBed.inject(QrApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('pide GET /merchant/place y entrega solo `data`', () => {
    let result: unknown;

    api.getPlace().subscribe((value) => (result = value));

    const req = http.expectOne(`${API}/merchant/place`);
    expect(req.request.method).toBe('GET');
    req.flush({ success: true, data: place });
    expect(result).toEqual(place);
  });

  it('pide el PNG del QR como binario', () => {
    let result: Blob | undefined;

    api.getPng().subscribe((value) => (result = value));

    const req = http.expectOne(`${API}/merchant/place/qr`);
    expect(req.request.method).toBe('GET');
    expect(req.request.responseType).toBe('blob');
    const png = new Blob(['png'], { type: 'image/png' });
    req.flush(png);
    expect(result).toBe(png);
  });

  it('pide el cartel PDF como binario', () => {
    let result: Blob | undefined;

    api.getPoster().subscribe((value) => (result = value));

    const req = http.expectOne(`${API}/merchant/place/qr/poster`);
    expect(req.request.method).toBe('GET');
    expect(req.request.responseType).toBe('blob');
    const pdf = new Blob(['pdf'], { type: 'application/pdf' });
    req.flush(pdf);
    expect(result).toBe(pdf);
  });
});
