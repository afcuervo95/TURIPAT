import {
  BusinessPlaceDto,
  CategoryDto,
} from '../models/place.model';

/**
 * Datos de prueba de M04 (Mockups 23/24/36). Solo se usan como respaldo cuando el
 * back no responde: la pantalla nunca queda en blanco (seguridad para la demo).
 */
export const PLACE_DEMO: BusinessPlaceDto = {
  id: 'demo-place',
  type: 'business',
  name: 'Taller de cerámica La Ceiba',
  shortDescription: 'Cerámica hecha a mano con arcilla de la región',
  culturalDescription:
    'Una familia de ceramistas que moldea piezas a mano con arcilla de la región desde hace tres generaciones. Puedes ver el torno y pintar tu propia pieza.',
  address: { line: 'Calle 20 #7-45', city: 'Pereira' },
  location: { latitude: 4.8133, longitude: -75.6961 },
  categoryIds: ['demo-artesania', 'demo-patrimonio'],
  photos: [
    { url: 'demo://temple' },
    { url: 'demo://coffee' },
    { url: 'demo://mountains' },
  ],
  openingHours: [
    { weekday: 1, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
    { weekday: 2, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
    { weekday: 3, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
    { weekday: 4, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
    { weekday: 5, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
    { weekday: 6, slots: [{ opensAt: '09:00', closesAt: '18:00' }] },
  ],
  averageVisitMinutes: 40,
  contact: null,
  status: 'draft',
};

const demoCategory = (
  id: string,
  code: string,
  name: string,
  sortOrder: number,
): CategoryDto => ({
  id,
  code,
  name,
  description: null,
  icon: null,
  appliesTo: ['business'],
  sortOrder,
  active: true,
});

/** Categorías del catálogo (los chips del mockup 23/24/36). */
export const CATEGORIES_DEMO: CategoryDto[] = [
  demoCategory('demo-artesania', 'artesania', 'Artesanía', 1),
  demoCategory('demo-patrimonio', 'patrimonio-vivo', 'Patrimonio vivo', 2),
  demoCategory('demo-gastronomia', 'gastronomia', 'Gastronomía', 3),
  demoCategory('demo-arquitectura', 'arquitectura', 'Arquitectura', 4),
  demoCategory('demo-cafe', 'cafe', 'Café', 5),
  demoCategory('demo-historia', 'historia', 'Historia', 6),
];

/** Las fotos demo son ilustraciones del sistema, no URLs. */
export const isDemoPhoto = (url: string): boolean => url.startsWith('demo://');

export const demoPhotoKind = (url: string): 'temple' | 'coffee' | 'mountains' => {
  const kind = url.replace('demo://', '');
  return kind === 'coffee' || kind === 'mountains' ? kind : 'temple';
};
