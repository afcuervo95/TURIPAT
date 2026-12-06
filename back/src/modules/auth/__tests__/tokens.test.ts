import { describe, expect, it } from 'vitest';
import { generateFamilyId, generateRefreshToken, hashRefreshToken, REFRESH_TTL_MS } from '../tokens';

describe('refresh token', () => {
  it('genera tokens opacos únicos que no son JWT', () => {
    const a = generateRefreshToken();
    const b = generateRefreshToken();

    expect(a).not.toBe(b);
    expect(a).not.toContain('.');
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('hashea con SHA-256 hex de forma determinista', () => {
    const token = generateRefreshToken();

    expect(hashRefreshToken(token)).toMatch(/^[a-f0-9]{64}$/);
    expect(hashRefreshToken(token)).toBe(hashRefreshToken(token));
    expect(hashRefreshToken(token)).not.toBe(hashRefreshToken(generateRefreshToken()));
  });

  it('genera un familyId de 32 hex, dentro del rango 8..64 del esquema', () => {
    const familyId = generateFamilyId();

    expect(familyId).toMatch(/^[a-f0-9]{32}$/);
  });

  it('fija la ventana de inactividad en 24 horas', () => {
    expect(REFRESH_TTL_MS).toBe(24 * 60 * 60 * 1000);
  });
});
