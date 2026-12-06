import type { ObjectId, Stored } from '../../common/db/collection';
import type { AccountRole } from '../../common/types/auth';

/** Estado de la cuenta. `pendingVerification` es el estado inicial del comercio (S1). */
export type AccountStatus = 'pendingVerification' | 'active' | 'suspended';

/** Motivos que acepta el `$jsonSchema` de `sessions` en `revocationReason`. */
export type RevocationReason = 'logout' | 'inactivity' | 'reuse' | 'administrative';

/** NIT con su dígito de verificación y la evidencia de la validación módulo 11. */
export interface Nit {
  number: string;
  checkDigit: number;
  verifiedByMod11: boolean;
  verifiedAt: Date | null;
}

export interface MerchantProfile {
  nit: Nit;
  legalName: string;
  phone?: string;
  contactEmail: string;
}

export interface AccountProvider {
  type: 'local' | 'google';
  /** Solo los proveedores externos lo traen; en "local" la credencial es email + hash. */
  sub?: string;
  linkedAt?: Date;
}

export interface AccountPreferences {
  interests?: ObjectId[];
  language?: string;
  notifications?: boolean;
}

/**
 * Documento de `accounts` **sin `_id`**: el identificador lo añade `Stored<T>`.
 *
 * No es un modelo Mongoose a propósito: el esquema vive en Mongo como `$jsonSchema`
 * y la entrada se valida con Zod, así que una tercera definición solo podría divergir
 * (ver `common/db/collection.ts`).
 */
export interface Account {
  createdAt?: Date;
  updatedAt?: Date;
  email: string;
  name: string;
  profilePhotoUrl?: string | null;
  role: AccountRole;
  status: AccountStatus;
  emailVerified: boolean;
  passwordHash: string | null;
  providers: AccountProvider[];
  preferences?: AccountPreferences | null;
  merchantProfile?: MerchantProfile | null;
  lastLoginAt?: Date | null;
  /** Intentos fallidos consecutivos y hasta cuándo está bloqueado el login (S2). */
  failedAttempts?: number;
  lockedUntil?: Date | null;
  deletedAt?: Date | null;
}

/** Documento de `sessions` sin `_id`. Una fila por sesión activa. */
export interface Session {
  accountId: ObjectId;
  familyId: string;
  /** SHA-256 hexadecimal del refresh token: el token en claro nunca se guarda. */
  tokenHash: string;
  issuedAt: Date;
  expiresAt: Date;
  lastUsedAt: Date;
  revokedAt?: Date | null;
  revocationReason?: RevocationReason | null;
  device?: { userAgent?: string; platform?: string } | null;
  ipHash?: string | null;
}

/** Lo que la API devuelve de una cuenta. **Nunca** incluye `passwordHash`. */
export interface AccountDto {
  id: string;
  email: string;
  name: string;
  role: AccountRole;
  status: AccountStatus;
  emailVerified: boolean;
  merchantProfile: MerchantProfile | null;
  lastLoginAt: Date | null;
}

export const toAccountDto = (account: Stored<Account>): AccountDto => ({
  id: account._id.toHexString(),
  email: account.email,
  name: account.name,
  role: account.role,
  status: account.status,
  emailVerified: account.emailVerified,
  merchantProfile: account.merchantProfile ?? null,
  lastLoginAt: account.lastLoginAt ?? null,
});

/** Par de tokens que devuelven el login y cada renovación. */
export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}
