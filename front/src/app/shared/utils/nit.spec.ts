import { computeNitCheckDigit, isValidNit } from './nit';

describe('NIT · dígito de verificación (módulo 11)', () => {
  it('calcula el dígito de los NIT de ejemplo del mockup y del back', () => {
    expect(computeNitCheckDigit('900123456')).toBe(8);
    expect(computeNitCheckDigit('890903938')).toBe(8);
  });

  it('valida el par número + dígito', () => {
    expect(isValidNit('900123456', 8)).toBe(true);
    expect(isValidNit('900123456', 7)).toBe(false);
  });

  it('rechaza formatos que no son solo dígitos o pasan de 15', () => {
    expect(computeNitCheckDigit('')).toBeNull();
    expect(computeNitCheckDigit('900.123.456')).toBeNull();
    expect(computeNitCheckDigit('1234567890123456')).toBeNull();
    expect(isValidNit('abc', 0)).toBe(false);
  });
});
