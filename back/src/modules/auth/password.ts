import { randomBytes, randomInt } from 'node:crypto';
import bcrypt from 'bcrypt';

/** Coste de bcrypt: equilibrio razonable entre seguridad y latencia en el login. */
const BCRYPT_ROUNDS = 12;

export const hashPassword = (plain: string): Promise<string> => bcrypt.hash(plain, BCRYPT_ROUNDS);

export const verifyPassword = (plain: string, hash: string): Promise<boolean> =>
  bcrypt.compare(plain, hash);

const LETTERS = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';

/**
 * Contraseña aleatoria para las cuentas que crean los comandos de consola (admin y datos de
 * prueba). 16 caracteres base64url (96 bits) más una letra y un dígito al final, para cumplir
 * **siempre** la política de `passwordSchema`: el base64url solo puede salir sin números.
 */
export const generatePassword = (): string =>
  `${randomBytes(12).toString('base64url')}${LETTERS[randomInt(LETTERS.length)]}${randomInt(10)}`;
