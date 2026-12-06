import { describe, expect, it } from 'vitest';
import { computeNitCheckDigit, isValidNit } from '../nit';

describe('dígito de verificación del NIT (módulo 11)', () => {
  it('calcula el dígito de un NIT real (890903938 → 8)', () => {
    expect(computeNitCheckDigit('890903938')).toBe(8);
  });

  it('acepta el número cuando el dígito enviado corresponde', () => {
    expect(isValidNit('890903938', 8)).toBe(true);
  });

  it('rechaza un dígito de verificación equivocado', () => {
    expect(isValidNit('890903938', 7)).toBe(false);
  });

  it('rechaza un número con caracteres que no son dígitos', () => {
    expect(isValidNit('890.903.938', 8)).toBe(false);
    expect(() => computeNitCheckDigit('890-903-938')).toThrowError(/NIT inválido/);
  });

  it('rechaza un número más largo de lo que alcanzan los pesos', () => {
    expect(isValidNit('8909039381234567', 8)).toBe(false);
  });
});
