import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '../config/api.config';
import { MOCK_CATEGORIES } from '../mocks/mock-catalog.api';
import { CatalogApi } from './catalog.api';

const API = 'http://api.test/api/v1';

describe('CatalogApi', () => {
  it('lista las categorías públicas de GET /categories', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: API },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    let result: unknown;

    TestBed.inject(CatalogApi)
      .categories()
      .subscribe((value) => (result = value));
    http.expectOne(`${API}/categories`).flush({ success: true, data: MOCK_CATEGORIES });

    expect(result).toEqual(MOCK_CATEGORIES);
    http.verify();
  });
});
