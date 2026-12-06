/**
 * Datos de prueba para la demo en Pereira. **No son datos de producción.**
 *
 * - Sitios patrimoniales: lugares públicos reales del centro de Pereira. Las coordenadas son
 *   aproximadas y los horarios son supuestos razonables para probar el motor (incluye una
 *   jornada partida y días cerrados).
 * - Negocios: **ficticios**, marcados con «(demo)», con cuentas de comercio de prueba.
 * - `popularity` varía para que la ruta B («menos concurrida») difiera de la A.
 */

type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;
interface Slot {
  opensAt: string;
  closesAt: string;
}
interface OpeningDay {
  weekday: Weekday;
  slots: Slot[];
}

/** Mismo horario los días indicados (1 = lunes … 7 = domingo). */
const hours = (days: readonly Weekday[], ...slots: Slot[]): OpeningDay[] =>
  days.map((weekday) => ({ weekday, slots }));

const EVERY_DAY: readonly Weekday[] = [1, 2, 3, 4, 5, 6, 7];
const MON_SAT: readonly Weekday[] = [1, 2, 3, 4, 5, 6];
const slot = (opensAt: string, closesAt: string): Slot => ({ opensAt, closesAt });

export interface DemoCategory {
  code: string;
  name: string;
  description: string;
  appliesTo: ('heritage' | 'business')[];
  sortOrder: number;
}

export const DEMO_CATEGORIES: readonly DemoCategory[] = [
  {
    code: 'museos-cultura',
    name: 'Museos y cultura',
    description: 'Museos, centros culturales y bibliotecas',
    appliesTo: ['heritage'],
    sortOrder: 0,
  },
  {
    code: 'iglesias-templos',
    name: 'Iglesias y templos',
    description: 'Arquitectura religiosa e historia de la ciudad',
    appliesTo: ['heritage'],
    sortOrder: 1,
  },
  {
    code: 'plazas-parques',
    name: 'Plazas y parques',
    description: 'Espacios públicos para caminar y descansar',
    appliesTo: ['heritage'],
    sortOrder: 2,
  },
  {
    code: 'arquitectura-historia',
    name: 'Arquitectura e historia',
    description: 'Obras y edificios emblemáticos',
    appliesTo: ['heritage'],
    sortOrder: 3,
  },
  {
    code: 'cafes-origen',
    name: 'Cafés de origen',
    description: 'Café del Paisaje Cultural Cafetero',
    appliesTo: ['business'],
    sortOrder: 4,
  },
  {
    code: 'artesanias',
    name: 'Artesanías',
    description: 'Talleres y artesanos locales',
    appliesTo: ['business'],
    sortOrder: 5,
  },
  {
    code: 'gastronomia-local',
    name: 'Gastronomía local',
    description: 'Cocina tradicional de la región',
    appliesTo: ['business'],
    sortOrder: 6,
  },
];

export interface DemoPlace {
  name: string;
  shortDescription: string;
  culturalDescription: string;
  address: { line: string; city: string; state: string; country: string };
  location: { latitude: number; longitude: number };
  categoryCodes: string[];
  openingHours: OpeningDay[];
  averageVisitMinutes: number;
  popularity: number;
}

const pereira = (line: string) => ({
  line,
  city: 'Pereira',
  state: 'Risaralda',
  country: 'Colombia',
});

export const DEMO_HERITAGE_SITES: readonly DemoPlace[] = [
  {
    name: 'Catedral de Nuestra Señora de la Pobreza',
    shortDescription: 'Catedral frente a la Plaza de Bolívar, con su techo de madera en celosía',
    culturalDescription:
      'Templo principal de Pereira. Su interior conserva una estructura de madera en forma de celosía que sostiene la cubierta, una de las piezas más reconocidas de la arquitectura de la ciudad.',
    address: pereira('Carrera 7 con Calle 19, Plaza de Bolívar'),
    location: { latitude: 4.81357, longitude: -75.69644 },
    categoryCodes: ['iglesias-templos', 'arquitectura-historia'],
    // Jornada partida: cierra al mediodía.
    openingHours: hours(EVERY_DAY, slot('07:00', '12:00'), slot('14:00', '19:00')),
    averageVisitMinutes: 30,
    popularity: 0.8,
  },
  {
    name: 'Plaza de Bolívar y el Bolívar Desnudo',
    shortDescription: 'Plaza fundacional con la escultura del Bolívar Desnudo de Rodrigo Arenas',
    culturalDescription:
      'Corazón histórico de la ciudad. La escultura de Rodrigo Arenas Betancourt, inaugurada en 1963, muestra a Bolívar desnudo sobre un caballo y es símbolo de Pereira.',
    address: pereira('Entre carreras 7 y 8, calles 19 y 20'),
    location: { latitude: 4.81375, longitude: -75.69545 },
    categoryCodes: ['plazas-parques', 'arquitectura-historia'],
    openingHours: hours(EVERY_DAY, slot('05:00', '23:00')),
    averageVisitMinutes: 20,
    popularity: 0.9,
  },
  {
    name: 'Mirador del Viaducto César Gaviria Trujillo',
    shortDescription: 'Puente atirantado que une Pereira y Dosquebradas sobre el río Otún',
    culturalDescription:
      'Obra de ingeniería inaugurada en 1997. Desde su acceso peatonal se observa el cañón del río Otún y el paisaje de la ciudad.',
    address: pereira('Avenida del Ferrocarril, acceso al viaducto'),
    location: { latitude: 4.82063, longitude: -75.69125 },
    categoryCodes: ['arquitectura-historia'],
    openingHours: hours(EVERY_DAY, slot('05:00', '22:00')),
    averageVisitMinutes: 25,
    popularity: 0.5,
  },
  {
    name: 'Museo de Arte de Pereira',
    shortDescription: 'Arte moderno y contemporáneo colombiano en la Avenida de las Américas',
    culturalDescription:
      'Museo con salas de exposición de artistas nacionales y de la región, programación educativa y actividades culturales.',
    address: pereira('Avenida de las Américas'),
    location: { latitude: 4.80286, longitude: -75.68196 },
    categoryCodes: ['museos-cultura'],
    // Cerrado los lunes.
    openingHours: [
      ...hours([2, 3, 4, 5], slot('09:00', '17:00')),
      ...hours([6, 7], slot('10:00', '17:00')),
    ],
    averageVisitMinutes: 60,
    popularity: 0.3,
  },
  {
    name: 'Centro Cultural Lucy Tejada',
    shortDescription: 'Centro cultural con salas de exposición y talleres artísticos',
    culturalDescription:
      'Espacio dedicado a la pintora pereirana Lucy Tejada. Reúne exposiciones, talleres y eventos de la escena cultural local.',
    address: pereira('Calle 10 con Carrera 16'),
    location: { latitude: 4.81215, longitude: -75.69157 },
    categoryCodes: ['museos-cultura'],
    openingHours: hours(MON_SAT, slot('08:00', '18:00')),
    averageVisitMinutes: 40,
    popularity: 0.1,
  },
  {
    name: 'Parque del Lago Uribe Uribe',
    shortDescription: 'Parque tradicional con lago, fuente luminosa y árboles centenarios',
    culturalDescription:
      'Uno de los parques más antiguos de la ciudad. Es punto de encuentro y escenario de eventos culturales y de las luces navideñas.',
    address: pereira('Carrera 7 con Calle 25'),
    location: { latitude: 4.8111, longitude: -75.693 },
    categoryCodes: ['plazas-parques'],
    openingHours: hours(EVERY_DAY, slot('06:00', '20:00')),
    averageVisitMinutes: 25,
    popularity: 0.6,
  },
  {
    name: 'Templo del Sagrado Corazón (Claret)',
    shortDescription: 'Templo de estilo neogótico cercano al centro histórico',
    culturalDescription:
      'Iglesia de los padres claretianos, de líneas neogóticas, que forma parte del recorrido de templos del centro de Pereira.',
    address: pereira('Carrera 4 con Calle 24'),
    location: { latitude: 4.8078, longitude: -75.6903 },
    categoryCodes: ['iglesias-templos'],
    openingHours: hours(EVERY_DAY, slot('07:00', '19:00')),
    averageVisitMinutes: 20,
    popularity: 0,
  },
  {
    name: 'Parque Olaya Herrera',
    shortDescription: 'Parque arborizado junto a la antigua estación del ferrocarril',
    culturalDescription:
      'Parque amplio ligado a la historia ferroviaria de la ciudad, con zonas verdes y espacios para caminar.',
    address: pereira('Calle 14 con Carrera 13'),
    location: { latitude: 4.8166, longitude: -75.7019 },
    categoryCodes: ['plazas-parques'],
    openingHours: hours(EVERY_DAY, slot('06:00', '21:00')),
    averageVisitMinutes: 30,
    popularity: 0.2,
  },
  {
    name: 'Teatro Municipal Santiago Londoño',
    shortDescription: 'Teatro histórico del centro con programación de artes escénicas',
    culturalDescription:
      'Escenario tradicional de la ciudad para teatro, música y danza. Su edificio hace parte del patrimonio arquitectónico del centro.',
    address: pereira('Calle 20 con Carrera 6'),
    location: { latitude: 4.8147, longitude: -75.6976 },
    categoryCodes: ['arquitectura-historia', 'museos-cultura'],
    openingHours: hours(MON_SAT, slot('09:00', '18:00')),
    averageVisitMinutes: 30,
    popularity: 0,
  },
  {
    name: 'Biblioteca Pública Ramón Correa Mejía',
    shortDescription: 'Biblioteca pública municipal con salas de lectura y exposiciones',
    culturalDescription:
      'Biblioteca de la ciudad con colecciones de historia regional, salas de lectura y actividades de promoción cultural.',
    address: pereira('Calle 10 con Carrera 16, junto al Lucy Tejada'),
    location: { latitude: 4.8118, longitude: -75.6917 },
    categoryCodes: ['museos-cultura'],
    openingHours: [
      ...hours([1, 2, 3, 4, 5], slot('08:00', '19:00')),
      ...hours([6], slot('09:00', '13:00')),
    ],
    averageVisitMinutes: 30,
    popularity: 0,
  },
];

export interface DemoBusiness extends DemoPlace {
  merchant: { legalName: string; email: string; nitNumber: string };
}

/** Negocios ficticios: el «(demo)» evita confundirlos con comercios reales. */
export const DEMO_BUSINESSES: readonly DemoBusiness[] = [
  {
    name: 'Café Tostado La Loma (demo)',
    shortDescription: 'Café de origen del Paisaje Cultural Cafetero, tostado en el local',
    culturalDescription:
      'Negocio de prueba. Cafetería familiar que compra café a fincas de la región y explica el proceso del grano a quien lo visita.',
    address: pereira('Calle 19 con Carrera 8'),
    location: { latitude: 4.813, longitude: -75.6948 },
    categoryCodes: ['cafes-origen'],
    openingHours: hours(EVERY_DAY, slot('07:00', '20:00')),
    averageVisitMinutes: 30,
    popularity: 0.4,
    merchant: {
      legalName: 'Café Tostado La Loma (demo) S.A.S.',
      email: 'demo.cafe@turipat.co',
      nitNumber: '900111111',
    },
  },
  {
    name: 'Taller Artesanal Guadua Viva (demo)',
    shortDescription: 'Artesanías en guadua y fique hechas por artesanos de Risaralda',
    culturalDescription:
      'Negocio de prueba. Taller donde se puede ver el trabajo en guadua y fique, materiales tradicionales de la región cafetera.',
    address: pereira('Carrera 9 con Calle 18'),
    location: { latitude: 4.8105, longitude: -75.6962 },
    categoryCodes: ['artesanias'],
    openingHours: hours(MON_SAT, slot('09:00', '18:00')),
    averageVisitMinutes: 40,
    popularity: 0,
    merchant: {
      legalName: 'Taller Artesanal Guadua Viva (demo) S.A.S.',
      email: 'demo.artesanias@turipat.co',
      nitNumber: '900222222',
    },
  },
  {
    name: 'Fonda Sabor Risaralda (demo)',
    shortDescription: 'Cocina tradicional paisa: bandeja, sancocho y fríjoles',
    culturalDescription:
      'Negocio de prueba. Restaurante de cocina tradicional del Eje Cafetero con recetas de la región.',
    address: pereira('Calle 21 con Carrera 7'),
    location: { latitude: 4.8158, longitude: -75.6941 },
    categoryCodes: ['gastronomia-local'],
    openingHours: hours(EVERY_DAY, slot('11:00', '21:00')),
    averageVisitMinutes: 60,
    popularity: 0.7,
    merchant: {
      legalName: 'Fonda Sabor Risaralda (demo) S.A.S.',
      email: 'demo.fonda@turipat.co',
      nitNumber: '900333333',
    },
  },
];
