import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_URL } from '@core/config/api.config';
import { CategoriesApi, toCategoryCode } from './categories.api';

const dto = {
  id: 'c1',
  code: 'cafe',
  name: 'Café',
  description: null,
  icon: 'coffee',
  appliesTo: ['business'],
  active: true,
};

describe('CategoriesApi', () => {
  let api: CategoriesApi;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_URL, useValue: 'http://api.test' },
      ],
    });
    api = TestBed.inject(CategoriesApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('lista desde GET /admin/categories con placesCount', () => {
    let result: unknown;
    api.list().subscribe((r) => (result = r));
    const req = httpMock.expectOne('http://api.test/admin/categories');
    expect(req.request.method).toBe('GET');
    req.flush({ success: true, data: [{ ...dto, placesCount: 4 }] });
    expect(result).toEqual([
      {
        id: 'c1',
        code: 'cafe',
        name: 'Café',
        description: '',
        places: 4,
        active: true,
        appliesTo: ['business'],
        icon: 'coffee',
      },
    ]);
  });

  it('crea con POST /categories enviando el code y appliesTo que exige el back', () => {
    api
      .create({
        name: ' Música tradicional ',
        description: 'Bambuco y pasillo',
        icon: 'face',
        active: true,
        appliesTo: ['heritage', 'business'],
      })
      .subscribe();
    const req = httpMock.expectOne('http://api.test/categories');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      code: 'musica-tradicional',
      name: 'Música tradicional',
      description: 'Bambuco y pasillo',
      icon: 'face',
      appliesTo: ['heritage', 'business'],
      active: true,
    });
    req.flush({ success: true, data: dto });
  });

  it('edita y activa/desactiva con PATCH /categories/:id', () => {
    let done = false;
    api.update('c1', { active: false }).subscribe(() => (done = true));
    const req = httpMock.expectOne('http://api.test/categories/c1');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ active: false });
    req.flush({ success: true, data: { ...dto, active: false } });
    expect(done).toBe(true);
  });

  it('el code del nombre es válido para el back (minúsculas, números y guiones)', () => {
    expect(toCategoryCode('Cafés de Origen!')).toBe('cafes-de-origen');
    expect(toCategoryCode('  Arte & Diseño 2  ')).toBe('arte-diseno-2');
  });
});
