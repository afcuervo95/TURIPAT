import { getCollection, type ObjectId, type Stored } from '../../common/db/collection';
import { AppError } from '../../common/errors/app-error';
import { isDuplicateKeyError } from '../../common/utils/mongo-errors';
import { signAccessToken } from '../../common/utils/token';
import type { CreateMerchantInput, CreateTouristInput, LoginInput } from './auth.schema';
import {
  toAccountDto,
  type Account,
  type AccountDto,
  type Session,
  type TokenPair,
} from './auth.model';
import { isValidNit } from './nit';
import { hashPassword, verifyPassword } from './password';
import {
  generateFamilyId,
  generateRefreshToken,
  hashRefreshToken,
  REFRESH_TTL_MS,
} from './tokens';

/** Colecciones de las que este módulo es dueño (`collection.ts` § regla de propiedad). */
const accounts = () => getCollection<Account>('accounts');
const sessions = () => getCollection<Session>('sessions');

/** Un solo mensaje para correo inexistente y clave equivocada: no se filtra la existencia. */
const INVALID_CREDENTIALS = 'Credenciales inválidas';
const INVALID_SESSION = 'Sesión no válida';

/** Fuerza bruta (S2): intentos fallidos seguidos que se toleran y cuánto dura el bloqueo. */
const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

/**
 * Suma un intento fallido y bloquea la cuenta al llegar al tope.
 *
 * El incremento es atómico (`$inc`), no un read-modify-write: si los intentos llegan
 * en paralelo cada uno suma exactamente uno y el bloqueo dispara igual. El filtro deja
 * fuera las cuentas ya bloqueadas, así un intento nuevo no extiende el bloqueo. Y el
 * contador se reinicia al bloquear, para que al vencer el cupo vuelva a estar completo.
 */
const registerFailedAttempt = async (account: Stored<Account>): Promise<void> => {
  const now = new Date();

  const updated = await accounts().findOneAndUpdate(
    {
      _id: account._id,
      $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }],
    },
    { $inc: { failedAttempts: 1 }, $set: { updatedAt: now } },
    { returnDocument: 'after' },
  );

  if (!updated || (updated.failedAttempts ?? 0) < MAX_FAILED_ATTEMPTS) {
    return;
  }

  // Solo bloquea la petición que llegó al tope: las demás ya ven el contador en cero.
  await accounts().updateOne(
    { _id: account._id, failedAttempts: { $gte: MAX_FAILED_ATTEMPTS } },
    {
      $set: {
        failedAttempts: 0,
        lockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60_000),
        updatedAt: now,
      },
    },
  );
};

/**
 * `verifyPassword` contra un hash de referencia cuando la cuenta no existe.
 *
 * Sin esto, un correo inexistente responde más rápido que uno real (no hay bcrypt)
 * y el tiempo de respuesta delata qué correos están registrados.
 */
let referenceHash: Promise<string> | undefined;
const burnPasswordTime = async (plain: string): Promise<void> => {
  referenceHash ??= hashPassword('referencia-para-igualar-el-tiempo-de-respuesta');
  await verifyPassword(plain, await referenceHash);
};

/**
 * M01 — registra un comercio con NIT validado (S1).
 *
 * La cuenta nace como `merchant` en `pendingVerification`: no pasa a `active` hasta
 * que publique su primer lugar. El NIT repetido avisa y no crea una segunda cuenta.
 */
export const registerMerchant = async (input: CreateMerchantInput): Promise<AccountDto> => {
  const email = input.email.toLowerCase();
  const { number, checkDigit } = input.nit;

  if (!isValidNit(number, checkDigit)) {
    throw AppError.badRequest('El dígito de verificación no corresponde al número de NIT');
  }

  const nitTaken = await accounts().findOne({ 'merchantProfile.nit.number': number });
  if (nitTaken) {
    throw AppError.conflict('Ya existe un comercio registrado con ese NIT');
  }

  if (await accounts().findOne({ email })) {
    throw AppError.conflict('Ya existe una cuenta con ese correo');
  }

  const now = new Date();
  const document: Account = {
    createdAt: now,
    updatedAt: now,
    email,
    name: input.legalName,
    role: 'merchant',
    status: 'pendingVerification',
    emailVerified: false,
    passwordHash: await hashPassword(input.password),
    providers: [{ type: 'local', linkedAt: now }],
    preferences: null,
    merchantProfile: {
      nit: { number, checkDigit, verifiedByMod11: true, verifiedAt: now },
      legalName: input.legalName,
      ...(input.phone ? { phone: input.phone } : {}),
      contactEmail: input.contactEmail.toLowerCase(),
    },
    lastLoginAt: null,
    deletedAt: null,
  };

  try {
    const { insertedId } = await accounts().insertOne(document as Stored<Account>);
    return toAccountDto({ ...document, _id: insertedId });
  } catch (error) {
    // El índice único es la última palabra: dos registros simultáneos con el mismo
    // correo o NIT pasan el chequeo previo y chocan aquí.
    if (isDuplicateKeyError(error)) {
      throw AppError.conflict('Ya existe una cuenta con ese correo o ese NIT');
    }
    throw error;
  }
};

/**
 * TP-87 — registra un turista (S3).
 *
 * La cuenta nace `active` con `emailVerified: false`: todavía no hay flujo de correo
 * y el login ya no filtra por rol, así que el turista puede usar la app de inmediato.
 * El rol lo pone el servidor; nunca llega en el cuerpo de la petición.
 */
export const registerTourist = async (input: CreateTouristInput): Promise<AccountDto> => {
  const email = input.email.toLowerCase();

  if (await accounts().findOne({ email })) {
    throw AppError.conflict('Ya existe una cuenta con ese correo');
  }

  const now = new Date();
  const document: Account = {
    createdAt: now,
    updatedAt: now,
    email,
    name: input.name,
    role: 'tourist',
    status: 'active',
    emailVerified: false,
    passwordHash: await hashPassword(input.password),
    providers: [{ type: 'local', linkedAt: now }],
    preferences: null,
    merchantProfile: null,
    lastLoginAt: null,
    deletedAt: null,
  };

  try {
    const { insertedId } = await accounts().insertOne(document as Stored<Account>);
    return toAccountDto({ ...document, _id: insertedId });
  } catch (error) {
    // El índice único resuelve la carrera: dos registros simultáneos con el mismo
    // correo pasan el chequeo previo y chocan acá.
    if (isDuplicateKeyError(error)) {
      throw AppError.conflict('Ya existe una cuenta con ese correo');
    }
    throw error;
  }
};

/**
 * Crea una cuenta de administrador. **No hay endpoint**: solo se usa desde la consola
 * (`npm run admin:create`), así nadie puede darse el rol admin por la API. Nace `active` y
 * entra con el mismo `POST /auth/login` que el resto de roles.
 */
export const createAdminAccount = async (input: CreateTouristInput): Promise<AccountDto> => {
  const email = input.email.toLowerCase();

  if (await accounts().findOne({ email })) {
    throw AppError.conflict('Ya existe una cuenta con ese correo');
  }

  const now = new Date();
  const document: Account = {
    createdAt: now,
    updatedAt: now,
    email,
    name: input.name,
    role: 'admin',
    status: 'active',
    emailVerified: true,
    passwordHash: await hashPassword(input.password),
    providers: [{ type: 'local', linkedAt: now }],
    preferences: null,
    merchantProfile: null,
    lastLoginAt: null,
    deletedAt: null,
  };

  try {
    const { insertedId } = await accounts().insertOne(document as Stored<Account>);
    return toAccountDto({ ...document, _id: insertedId });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw AppError.conflict('Ya existe una cuenta con ese correo');
    }
    throw error;
  }
};

/**
 * S6 — perfil de la cuenta dueña del token para `GET /auth/me`.
 *
 * `authenticate` ya contrastó la cuenta contra la base en esta misma petición; esto
 * solo la devuelve sin nada sensible. El 404 cubre la carrera de una cuenta borrada
 * entre los dos pasos.
 */
export const getAccountProfile = async (accountId: ObjectId): Promise<AccountDto> => {
  const account = await accounts().findOne({ _id: accountId });

  if (!account || account.deletedAt != null) {
    throw AppError.notFound('La cuenta no existe');
  }

  return toAccountDto(account);
};

/**
 * M02 — login (S2).
 *
 * Un solo login autentica a cualquier cuenta: turista, comercio o admin. Lo que cambia
 * por rol no es la entrada sino a dónde se llega después: `/merchant/*` exige `merchant`
 * y `/admin/*` exige `admin` (`authorize`), así que un turista se autentica pero no
 * entra al panel.
 *
 * Una cuenta `suspended` no entra acá; una `pendingVerification` sí, porque el comercio
 * necesita publicar su primer lugar para salir de ese estado.
 * Crea la sesión con su refresh token opaco; el de acceso es un JWT de 1 h.
 */
export const login = async (
  input: LoginInput,
  userAgent?: string,
): Promise<{ account: AccountDto } & TokenPair> => {
  const account = await accounts().findOne({ email: input.email.toLowerCase() });

  if (!account?.passwordHash) {
    await burnPasswordTime(input.password);
    throw AppError.unauthorized(INVALID_CREDENTIALS);
  }

  // Bloqueo por fuerza bruta: se corta antes de verificar la contraseña, así que ni la
  // correcta entra hasta que venza. El contador no se toca acá para no extenderlo.
  if (account.lockedUntil && account.lockedUntil.getTime() > Date.now()) {
    const minutes = Math.ceil((account.lockedUntil.getTime() - Date.now()) / 60_000);
    throw AppError.tooManyRequests(
      `Demasiados intentos fallidos. Vuelve a intentarlo en ${minutes} minuto${minutes === 1 ? '' : 's'}.`,
    );
  }

  if (!(await verifyPassword(input.password, account.passwordHash))) {
    await registerFailedAttempt(account);
    throw AppError.unauthorized(INVALID_CREDENTIALS);
  }

  // Recién después de verificar la contraseña: si no, el mensaje sería un oráculo de
  // qué cuentas están suspendidas.
  if (account.status === 'suspended') {
    throw AppError.forbidden('La cuenta está suspendida');
  }

  // Un solo login autentica a cualquier cuenta: turista, comercio o admin. El rol viaja
  // en el token y cada área decide quién entra con `authorize`: `/merchant/*` exige
  // merchant y `/admin/*` exige admin, así que un turista no llega al panel.

  const now = new Date();
  const refreshToken = generateRefreshToken();
  const session: Session = {
    accountId: account._id,
    familyId: generateFamilyId(),
    tokenHash: hashRefreshToken(refreshToken),
    issuedAt: now,
    expiresAt: new Date(now.getTime() + REFRESH_TTL_MS),
    lastUsedAt: now,
    revokedAt: null,
    revocationReason: null,
    device: userAgent ? { userAgent: userAgent.slice(0, 500) } : null,
    ipHash: null,
  };

  const { insertedId } = await sessions().insertOne(session as Stored<Session>);
  await accounts().updateOne(
    { _id: account._id },
    // Entrar bien limpia el historial de intentos fallidos.
    { $set: { lastLoginAt: now, updatedAt: now, failedAttempts: 0, lockedUntil: null } },
  );

  return {
    account: toAccountDto({ ...account, lastLoginAt: now }),
    accessToken: signAccessToken({
      accountId: account._id,
      role: account.role,
      sessionId: insertedId,
    }),
    refreshToken,
  };
};

/**
 * Renueva el par de tokens rotando el refresh token (S2).
 *
 * La rotación reemplaza el hash **en la misma fila**: hay una fila por sesión activa,
 * así que el token anterior deja de existir en la base y su reutilización se rechaza
 * (falla cerrada). El `findOneAndUpdate` filtra por el hash presentado, así que es un
 * compare-and-swap: de dos peticiones simultáneas con el mismo token, exactamente una
 * gana y la otra recibe 401 en lugar de un token que ya no existe.
 * Detectar la reutilización dentro de la familia y revocarla entera queda fuera de
 * esta historia: el esquema ya reserva el motivo `reuse` para cuando se implemente.
 */
export const refresh = async (refreshToken: string): Promise<TokenPair> => {
  const presentedHash = hashRefreshToken(refreshToken);
  const session = await sessions().findOne({ tokenHash: presentedHash });
  if (!session || session.revokedAt) {
    throw AppError.unauthorized(INVALID_SESSION);
  }

  const now = new Date();
  if (session.expiresAt.getTime() <= now.getTime()) {
    await sessions().updateOne(
      { _id: session._id },
      { $set: { revokedAt: now, revocationReason: 'inactivity' } },
    );
    throw AppError.unauthorized(INVALID_SESSION);
  }

  const account = await accounts().findOne({ _id: session.accountId });
  if (!account) {
    throw AppError.unauthorized(INVALID_SESSION);
  }

  // Una cuenta suspendida no renueva: se revoca la sesión en el servidor con el
  // motivo que el esquema reserva para eso, así la suspensión surte efecto ya.
  if (account.status === 'suspended') {
    await sessions().updateOne(
      { _id: session._id },
      { $set: { revokedAt: now, revocationReason: 'administrative' } },
    );
    throw AppError.unauthorized(INVALID_SESSION);
  }

  const nextRefreshToken = generateRefreshToken();
  // El filtro incluye el hash presentado: si otra petición rotó primero, el hash ya
  // cambió y esta actualización no encuentra la fila, así que no emite un token muerto.
  const rotated = await sessions().findOneAndUpdate(
    { _id: session._id, tokenHash: presentedHash, revokedAt: null },
    {
      $set: {
        tokenHash: hashRefreshToken(nextRefreshToken),
        issuedAt: now,
        lastUsedAt: now,
        expiresAt: new Date(now.getTime() + REFRESH_TTL_MS),
      },
    },
    { returnDocument: 'after' },
  );

  // Perdió el compare-and-swap: otra petición rotó este mismo token antes.
  if (!rotated) {
    throw AppError.unauthorized(INVALID_SESSION);
  }

  return {
    accessToken: signAccessToken({
      accountId: session.accountId,
      role: account.role,
      sessionId: session._id,
    }),
    refreshToken: nextRefreshToken,
  };
};

/**
 * Pasa la cuenta de comercio de `pendingVerification` a `active` (S1).
 *
 * Se llama cuando el comercio publica su primer lugar. Solo toca cuentas **pendientes**:
 * una cuenta suspendida nunca se reactiva por publicar, y una ya activa no se toca.
 */
export const activateMerchantAccount = async (accountId: ObjectId): Promise<void> => {
  await accounts().updateOne(
    { _id: accountId, role: 'merchant', status: 'pendingVerification' },
    { $set: { status: 'active', updatedAt: new Date() } },
  );
};

/**
 * Cierra la sesión revocándola en el servidor (S2).
 *
 * No informa el resultado: cerrar dos veces no es un error y un token desconocido
 * tampoco debe confirmar si existió.
 */
export const logout = async (refreshToken: string): Promise<void> => {
  await sessions().updateOne(
    { tokenHash: hashRefreshToken(refreshToken), revokedAt: null },
    { $set: { revokedAt: new Date(), revocationReason: 'logout' } },
  );
};
