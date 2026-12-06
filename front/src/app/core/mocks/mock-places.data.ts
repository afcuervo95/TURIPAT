import { GeoPoint } from '../models/geo.model';
import {
  OpeningDay,
  OpeningException,
  PlaceAddress,
  PlaceCategoryRef,
  PlaceType,
} from '../models/place.model';

/** Lugar de prueba: lo que devuelve la lista del back más los datos de su ficha pública. */
export interface MockPlace {
  readonly id: string;
  readonly type: PlaceType;
  readonly name: string;
  readonly location: GeoPoint;
  /** Datos de la ficha pública (`GET /places/:id`) que la lista no trae. */
  readonly categories: readonly PlaceCategoryRef[];
  readonly address: PlaceAddress;
  readonly rating: { readonly average: number; readonly total: number };
  /** Horario semanal de la ficha; si no se fija, usa el típico de los mockups. */
  readonly openingHours?: readonly OpeningDay[];
  /** Excepciones de la ficha; si no se fijan, no hay. */
  readonly exceptions?: readonly OpeningException[];
}

/** Horario semanal típico de los mockups: lunes a sábado de 9:00 a. m. a 6:00 p. m. */
export const MOCK_TYPICAL_HOURS: readonly OpeningDay[] = [
  { weekday: 1, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
  { weekday: 2, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
  { weekday: 3, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
  { weekday: 4, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
  { weekday: 5, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
  { weekday: 6, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
  { weekday: 7, slots: [] },
];

/** Horario de todos los días de la semana, con la misma franja. */
const everyDay = (opensAt: string, closesAt: string): readonly OpeningDay[] =>
  [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({ weekday, slots: [{ opensAt, closesAt }] }));

/** Horario que deja un día cerrado y abre el resto con la misma franja. */
const closedOn = (closedWeekday: number, opensAt: string, closesAt: string): readonly OpeningDay[] =>
  [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
    weekday,
    slots: weekday === closedWeekday ? [] : [{ opensAt, closesAt }],
  }));

/**
 * Lugares de ejemplo en el centro de Pereira para `useMocks` (sin back). Las coordenadas son
 * aproximadas; los talleres y cafés son ficticios (como en los mockups).
 */
export const MOCK_EXPLORE_PLACES: readonly MockPlace[] = [
  {
    id: 'plaza-de-bolivar',
    type: 'heritage',
    name: 'Plaza de Bolívar',
    location: { latitude: 4.8143, longitude: -75.6946 },
    categories: [{ id: 'cat-plaza', name: 'Plaza' }],
    address: { line: 'Carrera 6 #20-30', city: 'Pereira' },
    rating: { average: 4.8, total: 512 },
    openingHours: everyDay('06:00', '19:00'),
  },
  {
    id: 'catedral-nuestra-senora-de-la-pobreza',
    type: 'heritage',
    name: 'Catedral Nuestra Señora de la Pobreza',
    location: { latitude: 4.8139, longitude: -75.6953 },
    categories: [{ id: 'cat-iglesia', name: 'Iglesia' }],
    address: { line: 'Carrera 6 #21-11', city: 'Pereira' },
    rating: { average: 4.7, total: 208 },
  },
  {
    id: 'museo-lucy-tejada',
    type: 'heritage',
    name: 'Museo Lucy Tejada',
    location: { latitude: 4.8155, longitude: -75.694 },
    categories: [{ id: 'cat-museo', name: 'Museo' }],
    address: { line: 'Calle 22 #8-20', city: 'Pereira' },
    rating: { average: 4.5, total: 96 },
    openingHours: closedOn(1, '09:00', '17:00'),
  },
  {
    id: 'taller-ceramica-la-ceiba',
    type: 'business',
    name: 'Taller de cerámica La Ceiba',
    location: { latitude: 4.8132, longitude: -75.6925 },
    categories: [{ id: 'cat-artesania', name: 'Artesanía' }],
    address: { line: 'Calle 20 #7-45', city: 'Pereira' },
    rating: { average: 4.7, total: 38 },
  },
  {
    id: 'taller-tejidos-don-elias',
    type: 'business',
    name: 'Taller de tejidos Don Elías',
    location: { latitude: 4.8121, longitude: -75.6934 },
    categories: [{ id: 'cat-artesania', name: 'Artesanía' }],
    address: { line: 'Calle 19 #9-40', city: 'Pereira' },
    rating: { average: 4.6, total: 27 },
  },
  {
    id: 'cafe-de-la-plaza',
    type: 'business',
    name: 'Café de la Plaza',
    location: { latitude: 4.8147, longitude: -75.6958 },
    categories: [{ id: 'cat-cafe', name: 'Café' }],
    address: { line: 'Carrera 7 #20-15', city: 'Pereira' },
    rating: { average: 4.8, total: 143 },
    openingHours: everyDay('07:00', '20:00'),
  },
  {
    id: 'cocina-de-la-abuela',
    type: 'business',
    name: 'La Cocina de la Abuela',
    location: { latitude: 4.8162, longitude: -75.6968 },
    categories: [{ id: 'cat-gastronomia', name: 'Gastronomía' }],
    address: { line: 'Calle 21 #8-32', city: 'Pereira' },
    rating: { average: 4.9, total: 211 },
    openingHours: closedOn(1, '11:30', '21:00'),
  },
  {
    id: 'mercado-la-40',
    type: 'heritage',
    name: 'Plaza de mercado La 40',
    location: { latitude: 4.8081, longitude: -75.6902 },
    categories: [{ id: 'cat-comercio', name: 'Comercio local' }],
    address: { line: 'Calle 39 #8-20', city: 'Pereira' },
    rating: { average: 4.4, total: 87 },
  },
  {
    id: 'lago-uribe-uribe',
    type: 'heritage',
    name: 'Lago Uribe Uribe',
    location: { latitude: 4.8104, longitude: -75.6946 },
    categories: [{ id: 'cat-naturaleza', name: 'Naturaleza' }],
    address: { line: 'Carrera 15 #21-50', city: 'Pereira' },
    rating: { average: 4.7, total: 302 },
    openingHours: everyDay('06:00', '19:00'),
  },
  {
    id: 'museo-de-arte-de-pereira',
    type: 'heritage',
    name: 'Museo de Arte de Pereira',
    location: { latitude: 4.8063, longitude: -75.6813 },
    categories: [{ id: 'cat-museo', name: 'Museo' }],
    address: { line: 'Calle 22 #9-30', city: 'Pereira' },
    rating: { average: 4.6, total: 74 },
  },
  {
    id: 'jardin-botanico-utp',
    type: 'heritage',
    name: 'Jardín Botánico UTP',
    location: { latitude: 4.7922, longitude: -75.6893 },
    categories: [{ id: 'cat-naturaleza', name: 'Naturaleza' }],
    address: { line: 'Carrera 27 #44-35', city: 'Pereira' },
    rating: { average: 4.7, total: 189 },
  },
];
