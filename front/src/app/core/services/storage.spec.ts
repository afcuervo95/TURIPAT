import { TestBed } from '@angular/core/testing';
import { StorageService } from './storage';

describe('StorageService', () => {
  let service: StorageService;

  beforeEach(() => {
    localStorage.clear();
    service = TestBed.inject(StorageService);
  });

  afterEach(() => vi.restoreAllMocks());

  it('guarda y lee texto', () => {
    service.set('turipat.x', 'hola');
    expect(service.get('turipat.x')).toBe('hola');
  });

  it('guarda y lee JSON', () => {
    service.setJson('turipat.prefs', { hours: 6 });
    expect(localStorage.getItem('turipat.prefs')).toBe('{"hours":6}');
    expect(service.getJson<{ hours: number }>('turipat.prefs')).toEqual({ hours: 6 });
  });

  it('devuelve null si la clave no existe, se eliminó o el JSON está dañado', () => {
    expect(service.getJson('turipat.nada')).toBeNull();
    service.set('turipat.x', '1');
    service.remove('turipat.x');
    expect(service.get('turipat.x')).toBeNull();
    localStorage.setItem('turipat.roto', '{no es json');
    expect(service.getJson('turipat.roto')).toBeNull();
  });

  it('no falla si el almacenamiento lanza excepciones (modo privado)', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });

    expect(() => service.setJson('turipat.x', 1)).not.toThrow();
    expect(service.getJson('turipat.x')).toBeNull();
  });
});
