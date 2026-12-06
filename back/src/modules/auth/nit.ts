/**
 * Pesos del dígito de verificación del NIT (DIAN), de derecha a izquierda.
 * Alcanzan para un NIT de hasta 15 dígitos, el máximo que acepta el esquema.
 */
const WEIGHTS = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71] as const;

/**
 * Calcula el dígito de verificación de un NIT con el módulo 11 de la DIAN.
 *
 * Cada dígito se multiplica por su peso, de derecha a izquierda, y se suman los
 * productos. Si el resto de dividir la suma entre 11 es 0 o 1, ese resto es el
 * dígito; si no, el dígito es `11 - resto`.
 *
 * @throws Error si el número no son solo dígitos o excede 15 caracteres. Para una
 * validación sin excepciones usar `isValidNit`.
 */
export const computeNitCheckDigit = (number: string): number => {
  if (!/^[0-9]+$/.test(number) || number.length > WEIGHTS.length) {
    throw new Error(`NIT inválido: "${number}" no es un número de 1 a 15 dígitos`);
  }

  let sum = 0;
  for (let position = 0; position < number.length; position += 1) {
    const digit = Number(number[number.length - 1 - position]);
    sum += digit * (WEIGHTS[position] ?? 0);
  }

  const remainder = sum % 11;
  return remainder <= 1 ? remainder : 11 - remainder;
};

/** `true` si el número y su dígito de verificación se corresponden. */
export const isValidNit = (number: string, checkDigit: number): boolean => {
  try {
    return computeNitCheckDigit(number) === checkDigit;
  } catch {
    return false;
  }
};
