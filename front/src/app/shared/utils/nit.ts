/**
 * Pesos del dígito de verificación del NIT (DIAN), de derecha a izquierda. Mismo algoritmo que el
 * back (`TURIPAT-BACK/src/modules/auth/nit.ts`): alcanza para NIT de hasta 15 dígitos.
 */
const WEIGHTS = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71] as const;

/** Dígito de verificación (módulo 11) de un NIT escrito solo con dígitos; `null` si el formato no sirve. */
export const computeNitCheckDigit = (nit: string): number | null => {
  if (!/^[0-9]{1,15}$/.test(nit)) return null;

  let sum = 0;
  for (let position = 0; position < nit.length; position += 1) {
    sum += Number(nit[nit.length - 1 - position]) * (WEIGHTS[position] ?? 0);
  }
  const remainder = sum % 11;
  return remainder <= 1 ? remainder : 11 - remainder;
};

/** `true` si el número y su dígito se corresponden. */
export const isValidNit = (nit: string, checkDigit: number): boolean =>
  computeNitCheckDigit(nit) === checkDigit;
