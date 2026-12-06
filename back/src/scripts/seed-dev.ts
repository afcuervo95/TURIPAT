/**
 * Semilla de desarrollo: crea en la base local la cuenta de administrador, la del
 * comerciante (con su local) y datos demo para las pantallas del comerciante
 * (M04 «Mi negocio» y M07 «Canjear cupón»).
 *
 * Uso: `npm run seed` (con el `.env` apuntando a tu MongoDB local).
 * Se puede correr varias veces: cada registro se actualiza por su clave (correo,
 * código del cupón), nunca duplica.
 */
import mongoose from 'mongoose';
import { env } from '../config/env';
import { applyCollections } from '../database/apply-collections';
import { hashPassword } from '../modules/auth/password';

const PASSWORD = 'Turipat2026*';
const DAY = 24 * 60 * 60 * 1000;

const oid = (hex: string): mongoose.Types.ObjectId => new mongoose.Types.ObjectId(hex);

/** Ids estables: re-corriendo la semilla actualiza en vez de duplicar. */
const IDS = {
  admin: oid('690000000000000000000001'),
  merchant: oid('690000000000000000000002'),
  tourist: oid('690000000000000000000003'),
  place: oid('690000000000000000000010'),
  catArtesania: oid('690000000000000000000021'),
  catPatrimonio: oid('690000000000000000000022'),
  catGastronomia: oid('690000000000000000000023'),
  catArquitectura: oid('690000000000000000000024'),
  catCafe: oid('690000000000000000000025'),
  catHistoria: oid('690000000000000000000026'),
  promo10: oid('690000000000000000000031'),
  promo2x1: oid('690000000000000000000032'),
};

const now = new Date();

const upsert = async (
  collection: string,
  filter: Record<string, unknown>,
  doc: Record<string, unknown>,
): Promise<void> => {
  const { _id, ...changes } = doc;
  await mongoose.connection.db!.collection(collection).updateOne(
    filter,
    _id === undefined ? { $set: changes } : { $set: changes, $setOnInsert: { _id } },
    { upsert: true },
  );
};

const account = (
  _id: mongoose.Types.ObjectId,
  email: string,
  name: string,
  role: 'tourist' | 'merchant' | 'admin',
  merchantProfile: Record<string, unknown> | null,
  passwordHash: string,
): Record<string, unknown> => ({
  _id,
  email,
  name,
  role,
  status: 'active',
  emailVerified: true,
  passwordHash,
  providers: [{ type: 'local', linkedAt: now }],
  preferences: null,
  merchantProfile,
  lastLoginAt: null,
  failedAttempts: 0,
  lockedUntil: null,
  deletedAt: null,
  createdAt: now,
  updatedAt: now,
});

const category = (
  _id: mongoose.Types.ObjectId,
  code: string,
  name: string,
  sortOrder: number,
): Record<string, unknown> => ({
  _id,
  code,
  name,
  icon: null,
  appliesTo: ['business'],
  sortOrder,
  active: true,
  createdAt: now,
  updatedAt: now,
});

const coupon = (
  code: string,
  promotionId: mongoose.Types.ObjectId,
  status: 'issued' | 'redeemed' | 'expired',
  times: { issuedAt: Date; expiresAt: Date; redeemedAt?: Date; channel?: 'manual' | 'scan' },
): Record<string, unknown> => ({
  code,
  promotionId,
  placeId: IDS.place,
  // Dueño del cupón = el turista que lo tiene (R13): uno distinto por cupón.
  ownerId: new mongoose.Types.ObjectId(),
  status,
  issuedAt: times.issuedAt,
  issueDay: times.issuedAt.toISOString().slice(0, 10),
  expiresAt: times.expiresAt,
  redeemedAt: times.redeemedAt ?? null,
  redeemedById: times.redeemedAt ? IDS.merchant : null,
  redemptionChannel: times.redeemedAt ? (times.channel ?? 'manual') : null,
  itineraryId: null,
  createdAt: times.issuedAt,
});

const main = async (): Promise<void> => {
  await mongoose.connect(env.MONGODB_URI);
  const db = mongoose.connection.db!;
  console.log(`Conectado a ${db.databaseName}`);

  // Validadores e índices reales de las colecciones.
  await applyCollections();

  const passwordHash = await hashPassword(PASSWORD);

  // ── Cuentas ────────────────────────────────────────────────────────────────
  await upsert(
    'accounts',
    { _id: IDS.admin },
    account(
      IDS.admin,
      'admin@turipat.co',
      'Administrador TURIPAT',
      'admin',
      null,
      passwordHash,
    ),
  );
  await upsert(
    'accounts',
    { _id: IDS.merchant },
    account(
      IDS.merchant,
      'comercio@turipat.co',
      'María Restrepo',
      'merchant',
      {
        nit: { number: '900123456', checkDigit: 3, verifiedByMod11: true, verifiedAt: now },
        legalName: 'Taller de cerámica La Ceiba',
        phone: '+57 300 123 4567',
        contactEmail: 'laceiba@correo.com',
      },
      passwordHash,
    ),
  );
  await upsert(
    'accounts',
    { _id: IDS.tourist },
    account(IDS.tourist, 'turista@turipat.co', 'Turista de prueba', 'tourist', null, passwordHash),
  );

  // ── Categorías del catálogo (chips de M04) ─────────────────────────────────
  await upsert('categories', { _id: IDS.catArtesania }, category(IDS.catArtesania, 'artesania', 'Artesanía', 1));
  await upsert('categories', { _id: IDS.catPatrimonio }, category(IDS.catPatrimonio, 'patrimonio-vivo', 'Patrimonio vivo', 2));
  await upsert('categories', { _id: IDS.catGastronomia }, category(IDS.catGastronomia, 'gastronomia', 'Gastronomía', 3));
  await upsert('categories', { _id: IDS.catArquitectura }, category(IDS.catArquitectura, 'arquitectura', 'Arquitectura', 4));
  await upsert('categories', { _id: IDS.catCafe }, category(IDS.catCafe, 'cafe', 'Café', 5));
  await upsert('categories', { _id: IDS.catHistoria }, category(IDS.catHistoria, 'historia', 'Historia', 6));

  // ── Local del comerciante (los datos del mockup 23/24/36) ──────────────────
  const weekdayHours = [1, 2, 3, 4, 5, 6].map((weekday) => ({
    weekday,
    slots: [{ opensAt: '09:00', closesAt: '18:00' }],
  }));
  await upsert(
    'places',
    { _id: IDS.place },
    {
      _id: IDS.place,
      type: 'business',
      name: 'Taller de cerámica La Ceiba',
      shortDescription: 'Cerámica hecha a mano con arcilla de la región',
      culturalDescription:
        'Una familia de ceramistas que moldea piezas a mano con arcilla de la región desde hace tres generaciones. Puedes ver el torno y pintar tu propia pieza.',
      address: { line: 'Calle 20 #7-45', city: 'Pereira' },
      location: { type: 'Point', coordinates: [-75.6961, 4.8133] },
      categories: [IDS.catArtesania, IDS.catPatrimonio],
      photos: [],
      openingHours: weekdayHours,
      averageVisitMinutes: 40,
      contact: { phone: '+57 300 123 4567' },
      ownerId: IDS.merchant,
      qr: { token: 'la-ceiba-demo', generatedAt: now, active: true },
      status: 'published',
      publishedAt: now,
      metrics: { averageRating: 4.8, totalRatings: 12, totalCheckins: 30, popularity: 0.5 },
      createdById: IDS.merchant,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    },
  );

  // ── Promociones (M07 muestra el título de la promoción del cupón) ─────────
  const promotion = (
    _id: mongoose.Types.ObjectId,
    title: string,
    discountType: string,
    value: number | null,
  ): Record<string, unknown> => ({
    _id,
    placeId: IDS.place,
    ownerId: IDS.merchant,
    title,
    description: 'Beneficio para visitantes del Taller de cerámica La Ceiba.',
    discountType,
    value,
    currency: 'COP',
    validity: { from: new Date(now.getTime() - 30 * DAY), to: new Date(now.getTime() + 60 * DAY) },
    limit: { perDay: 10, total: 100 },
    status: 'active',
    imageUrl: null,
    createdAt: now,
    updatedAt: now,
  });
  await upsert('promotions', { _id: IDS.promo10 }, promotion(IDS.promo10, '10% en artesanías', 'percentage', 10));
  await upsert('promotions', { _id: IDS.promo2x1 }, promotion(IDS.promo2x1, 'Pinta tu pieza, 2x1', 'product', null));

  // ── Cupones (M07 · «Canjear cupón» y «Canjes recientes») ───────────────────
  // El del mockup: CER-7K4M-29 (vigente, listo para canjear en la demo).
  const coupons = [
    coupon('CER7K4M29', IDS.promo10, 'issued', {
      issuedAt: new Date(now.getTime() - 2 * 60 * 60 * 1000),
      expiresAt: new Date(now.getTime() + 5 * DAY),
    }),
    coupon('ARTES10A2', IDS.promo10, 'redeemed', {
      issuedAt: new Date(now.getTime() - 5 * 60 * 60 * 1000),
      expiresAt: new Date(now.getTime() + 5 * DAY),
      redeemedAt: new Date(now.getTime() - 4 * 60 * 60 * 1000),
      channel: 'scan',
    }),
    coupon('PINTA2X11', IDS.promo2x1, 'redeemed', {
      issuedAt: new Date(now.getTime() - 6 * 60 * 60 * 1000),
      expiresAt: new Date(now.getTime() + 5 * DAY),
      redeemedAt: new Date(now.getTime() - 5 * 60 * 60 * 1000),
    }),
    coupon('ARTES10A3', IDS.promo10, 'redeemed', {
      issuedAt: new Date(now.getTime() - 30 * 60 * 60 * 1000),
      expiresAt: new Date(now.getTime() + 2 * DAY),
      redeemedAt: new Date(now.getTime() - 28 * 60 * 60 * 1000),
      channel: 'scan',
    }),
    coupon('PINTA2X12', IDS.promo2x1, 'expired', {
      issuedAt: new Date(now.getTime() - 32 * 60 * 60 * 1000),
      expiresAt: new Date(now.getTime() - 27 * 60 * 60 * 1000),
    }),
  ];
  for (const doc of coupons) {
    await upsert('coupons', { code: doc.code }, doc);
  }

  const counts = await Promise.all(
    ['accounts', 'categories', 'places', 'promotions', 'coupons'].map(async (name) => ({
      name,
      count: await db.collection(name).countDocuments(),
    })),
  );
  console.log('Listo ✓  Base:', db.databaseName);
  for (const { name, count } of counts) {
    console.log(`  ${name}: ${count}`);
  }
  console.log('\nCuentas (contraseña para todas: Turipat2026*):');
  console.log('  admin@turipat.co     → administrador');
  console.log('  comercio@turipat.co  → comerciante (Taller de cerámica La Ceiba)');
  console.log('  turista@turipat.co   → turista');
  console.log('\nCupón para la demo de M07: CER-7K4M-29 (se dicta con guiones, el back lo entiende).');

  await mongoose.disconnect();
};

main()
  .then(async () => {
    await mongoose.disconnect().catch(() => undefined);
    process.exit(0);
  })
  .catch(async (error) => {
    console.error('La semilla falló:', error);
    await mongoose.disconnect().catch(() => undefined);
    process.exit(1);
  });
