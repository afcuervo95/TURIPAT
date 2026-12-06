import { describe, expect, it } from 'vitest';
import { buildPlaceShortCode } from './place-code';

const ID = '66a1b2c3d4e5f60718293a4b';

describe('buildPlaceShortCode', () => {
  it('arma «ABC-0000»: 3 letras de la categoría y 4 dígitos', () => {
    expect(buildPlaceShortCode(ID, 'Cerámica')).toMatch(/^CER-\d{4}$/);
  });

  it('es estable para el mismo lugar y distinto entre lugares', () => {
    const other = '66a1b2c3d4e5f60718293a4c';
    expect(buildPlaceShortCode(ID, 'Cerámica')).toBe(buildPlaceShortCode(ID, 'Cerámica'));
    expect(buildPlaceShortCode(ID, 'Cerámica')).not.toBe(buildPlaceShortCode(other, 'Cerámica'));
  });

  it('quita tildes y símbolos del nombre de la categoría', () => {
    expect(buildPlaceShortCode(ID, 'Café & Gastronomía')).toMatch(/^CAF-\d{4}$/);
    expect(buildPlaceShortCode(ID, 'Ñandú')).toMatch(/^NAN-\d{4}$/);
  });

  it('usa LOC sin categoría o con menos de 3 letras', () => {
    expect(buildPlaceShortCode(ID, null)).toMatch(/^LOC-\d{4}$/);
    expect(buildPlaceShortCode(ID, '12')).toMatch(/^LOC-\d{4}$/);
  });

  it('calcula los dígitos con el contador del ObjectId', () => {
    // 0x00002A = 42
    expect(buildPlaceShortCode('66a1b2c3d4e5f6071800002a', 'Cerámica')).toBe('CER-0042');
  });
});
