import { TestBed } from '@angular/core/testing';
import { ANONYMOUS_ID_KEY, AnonymousIdService } from './anonymous-id';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

describe('AnonymousIdService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  it('crea un UUID la primera vez y lo guarda en localStorage', () => {
    const id = TestBed.inject(AnonymousIdService).get();

    expect(id).toMatch(UUID);
    expect(localStorage.getItem(ANONYMOUS_ID_KEY)).toBe(id);
  });

  it('reutiliza el id guardado en lugar de crear otro', () => {
    const saved = '3f1a7c9e-5b2d-4e8a-9c41-0d6f2a7b8e15';
    localStorage.setItem(ANONYMOUS_ID_KEY, saved);

    const service = TestBed.inject(AnonymousIdService);

    expect(service.get()).toBe(saved);
    expect(service.get()).toBe(saved);
  });

  it('reemplaza un valor guardado que no es un UUID', () => {
    localStorage.setItem(ANONYMOUS_ID_KEY, 'no-es-uuid');

    const id = TestBed.inject(AnonymousIdService).get();

    expect(id).toMatch(UUID);
    expect(localStorage.getItem(ANONYMOUS_ID_KEY)).toBe(id);
  });
});
