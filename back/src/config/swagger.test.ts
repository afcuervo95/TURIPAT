import { describe, expect, it } from 'vitest';
import { swaggerSpec } from './swagger';

/** Un tag por grupo de endpoints del contrato, para que la UI no los mezcle. */
const MODULE_TAGS = [
  'Auth',
  'Catalog',
  'Places',
  'Itineraries',
  'Checkins',
  'Ratings',
  'Promotions',
  'Coupons',
  'Analytics',
];

const spec = swaggerSpec as {
  tags: { name: string }[];
  components: { securitySchemes: Record<string, unknown> };
  paths: Record<string, unknown>;
};

/**
 * Rutas que deben existir en la documentación. `swagger-jsdoc` **no lanza** cuando
 * un bloque `@openapi` tiene YAML inválido: lo descarta del spec y sigue, así que
 * solo un test sobre `paths` caza esa clase de error (regresión 2026-11-12: la ficha
 * pública `/places/{id}` desapareció del spec por un `description` sin comillas).
 */
const DOCUMENTED_PATHS = [
  '/places',
  '/places/{id}',
  '/q/{token}',
  '/admin/heritage-sites',
  '/admin/heritage-sites/{id}',
  '/admin/heritage-sites/{id}/publish',
  '/admin/heritage-sites/{id}/unpublish',
  '/admin/heritage-sites/{id}/photos',
  '/admin/heritage-sites/{id}/photos/order',
  '/merchant/place',
  '/merchant/place/photos',
  '/merchant/place/photos/order',
  '/merchant/place/qr',
  '/merchant/place/qr/poster',
  '/merchant/place/qr/regenerate',
  '/itineraries',
  '/itineraries/suggest',
  '/itineraries/{id}',
  '/itineraries/{id}/optimize',
  '/itineraries/{id}/stops/order',
  '/itineraries/{id}/stops/{placeId}',
  '/itineraries/{id}/stops/{placeId}/directions',
  '/itineraries/{id}/stops/{placeId}/replace',
  '/itineraries/{id}/stops/{placeId}/replacements',
  '/examples',
  '/examples/{id}',
  '/categories',
  '/categories/{id}',
  '/admin/categories',
  '/promotions',
  '/merchant/coupons/validate',
  '/merchant/dashboard',
  '/merchant/coupons/redeem',
  '/merchant/coupons/redemptions',
  '/auth/merchants',
  '/auth/tourists',
  '/auth/me',
  '/auth/login',
  '/auth/refresh',
  '/auth/logout',
];

describe('swagger', () => {
  it('declara un tag por módulo de dominio', () => {
    const tags = spec.tags.map((tag) => tag.name);

    for (const tag of MODULE_TAGS) {
      expect(tags).toContain(tag);
    }
  });

  it('mantiene el esquema de seguridad bearer para los endpoints privados', () => {
    expect(spec.components.securitySchemes).toHaveProperty('bearerAuth');
  });

  it('documenta la ruta y el error 422 de generación de sugerencias', () => {
    const suggestion = spec.paths['/itineraries/suggest'] as {
      post?: { responses?: Record<string, unknown>; security?: unknown };
    };

    expect(suggestion).toHaveProperty('post');
    expect(suggestion.post?.responses).toHaveProperty('422');
    expect(suggestion.post).not.toHaveProperty('security');
  });

  it('documenta exactamente las rutas implementadas', () => {
    // Igualdad exacta en ambos sentidos: un bloque @openapi mal formado desaparece
    // del spec, y un endpoint nuevo queda a la vista hasta documentarlo acá.
    expect(Object.keys(spec.paths).sort()).toEqual([...DOCUMENTED_PATHS].sort());
  });
});
