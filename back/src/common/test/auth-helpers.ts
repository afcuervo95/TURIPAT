import { mongo } from 'mongoose';
import { getCollection } from '../db/collection';
import type { AccountRole } from '../types/auth';
import { signAccessToken } from '../utils/token';

/**
 * Cuentas fijas para los tests.
 *
 * Desde que `authenticate` valida la cuenta en cada request, un token con un `_id`
 * inventado responde 401. Estos ids son estables para que `bearerFor(role)` firme un
 * token que corresponda a una cuenta **real**, sembrada por `seedTestActors`.
 */
export const TEST_ACTOR_IDS = {
  tourist: new mongo.ObjectId('64f0000000000000000000a1'),
  /** Un segundo turista, para los tests de "otra cuenta". */
  otherTourist: new mongo.ObjectId('64f0000000000000000000a5'),
  merchant: new mongo.ObjectId('64f0000000000000000000a2'),
  /** Un segundo comercio, para los tests de propiedad ("el local de otro"). */
  otherMerchant: new mongo.ObjectId('64f0000000000000000000a4'),
  admin: new mongo.ObjectId('64f0000000000000000000a3'),
} as const;

const now = (): Date => new Date();

const merchantProfile = (legalName: string, nit: string, checkDigit: number) => ({
  nit: { number: nit, checkDigit, verifiedByMod11: true, verifiedAt: now() },
  legalName,
  phone: '+57 300 123 4567',
  contactEmail: `${legalName.replace(/\s+/g, '.').toLowerCase()}@turipat.co`,
});

/**
 * Inserta las cuentas de `TEST_ACTOR_IDS` con datos que pasan el `$jsonSchema`:
 * los comercios llevan `merchantProfile` y los demás lo llevan en `null`.
 *
 * Va **después** de `clearTestDatabase`, que vacía la base en cada test.
 */
export const seedTestActors = async (): Promise<void> => {
  const accounts = getCollection<Record<string, unknown>>('accounts');
  const base = { emailVerified: false, passwordHash: null, providers: [{ type: 'local' }] };

  await accounts.insertMany([
    {
      ...base,
      _id: TEST_ACTOR_IDS.tourist,
      email: 'turista@turipat.co',
      name: 'Turista de prueba',
      role: 'tourist',
      status: 'active',
      merchantProfile: null,
      createdAt: now(),
      updatedAt: now(),
    },
    {
      ...base,
      _id: TEST_ACTOR_IDS.otherTourist,
      email: 'otro.turista@turipat.co',
      name: 'Otro turista',
      role: 'tourist',
      status: 'active',
      merchantProfile: null,
      createdAt: now(),
      updatedAt: now(),
    },
    {
      ...base,
      _id: TEST_ACTOR_IDS.merchant,
      email: 'comercio@turipat.co',
      name: 'Comercio de prueba',
      role: 'merchant',
      status: 'active',
      merchantProfile: merchantProfile('Comercio de prueba', '900123456', 8),
      createdAt: now(),
      updatedAt: now(),
    },
    {
      ...base,
      _id: TEST_ACTOR_IDS.otherMerchant,
      email: 'otro.comercio@turipat.co',
      name: 'Otro comercio',
      role: 'merchant',
      status: 'active',
      merchantProfile: merchantProfile('Otro comercio', '900654321', 4),
      createdAt: now(),
      updatedAt: now(),
    },
    {
      ...base,
      _id: TEST_ACTOR_IDS.admin,
      email: 'admin@turipat.co',
      name: 'Admin de prueba',
      role: 'admin',
      status: 'active',
      merchantProfile: null,
      createdAt: now(),
      updatedAt: now(),
    },
  ] as never);
};

/**
 * Cabecera `Authorization` con un access token real para el rol dado (solo para tests).
 * Por defecto usa el id de `TEST_ACTOR_IDS`, que `seedTestActors` deja en la base.
 */
export const bearerFor = (
  role: AccountRole,
  accountId: mongo.ObjectId = TEST_ACTOR_IDS[role],
): string => `Bearer ${signAccessToken({ accountId, role, sessionId: new mongo.ObjectId() })}`;
