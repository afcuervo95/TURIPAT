export type Role = 'tourist' | 'merchant' | 'admin';
export type AccountStatus = 'pendingVerification' | 'active' | 'suspended';

export interface Account {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: AccountStatus;
  emailVerified: boolean;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export type LoginResult = TokenPair & { account: Account };

export interface LoginRequest {
  email: string;
  password: string;
}

/** Cuerpo de `POST /auth/tourists` (T11). El rol lo pone el servidor. */
export interface RegisterTouristRequest {
  name: string;
  email: string;
  password: string;
}

/** Cuerpo de `POST /auth/merchants` (M01). */
export interface RegisterMerchantRequest {
  legalName: string;
  nit: { number: string; checkDigit: number };
  /** Opcional: el mockup M01 no lo pide y el back lo acepta sin él. */
  phone?: string;
  contactEmail: string;
  email: string;
  password: string;
}
