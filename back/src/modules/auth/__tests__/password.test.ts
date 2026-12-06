import { describe, expect, it } from 'vitest';
import { createTouristSchema } from '../auth.schema';
import { generatePassword, hashPassword, verifyPassword } from '../password';

describe('password', () => {
  it('hashea sin exponer el texto plano y verifica la clave correcta', async () => {
    const hash = await hashPassword('Secreto123');

    expect(hash).not.toContain('Secreto123');
    expect(hash).toMatch(/^\$2[aby]\$/);
    await expect(verifyPassword('Secreto123', hash)).resolves.toBe(true);
    await expect(verifyPassword('OtraClave456', hash)).resolves.toBe(false);
  });

  it('genera un hash distinto para la misma clave (salt aleatorio)', async () => {
    const a = await hashPassword('Secreto123');
    const b = await hashPassword('Secreto123');

    expect(a).not.toBe(b);
  });

  it('generatePassword siempre cumple la política de contraseñas y no se repite', () => {
    const generated = Array.from({ length: 2000 }, generatePassword);

    for (const password of generated) {
      expect(createTouristSchema.shape.password.safeParse(password).success).toBe(true);
    }
    expect(new Set(generated).size).toBe(generated.length);
  });
});
