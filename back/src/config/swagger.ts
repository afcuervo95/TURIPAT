import path from 'node:path';
import swaggerJsdoc from 'swagger-jsdoc';
import { env } from './env';

// Las anotaciones @openapi viven en los *.routes.ts de cada módulo (.ts en dev, .js tras compilar).
// El glob debe usar "/" incluso en Windows.
const modulesGlob = path
  .join(__dirname, '..', 'modules', '**', '*.routes.{ts,js}')
  .replaceAll('\\', '/');

export const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.3',
    info: {
      title: 'TURIPAT API',
      version: '1.0.0',
      description: 'API REST del Ecosistema Inteligente para Turismo Patrimonial.',
    },
    servers: [{ url: env.API_PREFIX, description: 'API base' }],
    tags: [
      { name: 'Health', description: 'Estado del servicio' },
      { name: 'Auth', description: 'Registro, login, sesiones y preferencias' },
      { name: 'Catalog', description: 'Categorías de lugares y sitios patrimoniales' },
      { name: 'Places', description: 'Lugares: búsqueda, ficha, fotos y QR' },
      { name: 'Itineraries', description: 'Rutas sugeridas, edición y optimización' },
      { name: 'Checkins', description: 'Check-in por QR y afluencia agregada' },
      { name: 'Ratings', description: 'Calificaciones de lugares (parte del módulo checkins)' },
      { name: 'Promotions', description: 'Promociones y cupones' },
      { name: 'Coupons', description: 'Validación y canje de cupones en caja (M07)' },
      { name: 'Analytics', description: 'Métricas agregadas del comercio' },
      { name: 'Examples', description: 'Módulo didáctico de referencia para crear nuevos endpoints' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
      schemas: {
        Example: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid', example: '3f1a7c9e-...' },
            name: { type: 'string', example: 'Ciudadela histórica' },
            description: { type: 'string', nullable: true, example: 'Centro histórico' },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        Category: {
          type: 'object',
          properties: {
            id: { type: 'string', example: '665f1c2e9b1d8a0012a4c3d1' },
            code: { type: 'string', example: 'museos' },
            name: { type: 'string', example: 'Museos' },
            description: { type: 'string', nullable: true },
            icon: { type: 'string', nullable: true },
            appliesTo: {
              type: 'array',
              items: { type: 'string', enum: ['heritage', 'business'] },
            },
            sortOrder: { type: 'integer', example: 0 },
            active: { type: 'boolean', example: true },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        AdminCategory: {
          allOf: [
            { $ref: '#/components/schemas/Category' },
            {
              type: 'object',
              properties: {
                placesCount: {
                  type: 'integer',
                  minimum: 0,
                  example: 12,
                  description: 'Lugares no borrados (en cualquier estado) que usan la categoría',
                },
              },
            },
          ],
        },
        PlaceListItem: {
          type: 'object',
          description:
            'Fila del listado público de lugares (T01). `distanceM` solo viene si la petición trae `near`.',
          properties: {
            _id: { type: 'string', pattern: '^[0-9a-f]{24}$', example: '656000000000000000000001' },
            type: { type: 'string', enum: ['heritage', 'business'], example: 'business' },
            name: { type: 'string', example: 'Café Patrimonio' },
            distanceM: { type: 'integer', nullable: true, example: 340 },
          },
        },
        PlacePublicDetail: {
          type: 'object',
          description:
            'Ficha pública de un lugar (contrato §5.3, primera rebanada; T07). Solo lo publicado.',
          properties: {
            _id: { type: 'string', pattern: '^[0-9a-f]{24}$', example: '656000000000000000000007' },
            type: { type: 'string', enum: ['heritage', 'business'], example: 'business' },
            name: { type: 'string', example: 'Taller de cerámica La Ceiba' },
            categories: {
              type: 'array',
              description: 'Resueltas a `{ id, name }`; una categoría desactivada conserva su nombre.',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string', example: '655000000000000000000005' },
                  name: { type: 'string', example: 'Artesanía' },
                },
              },
            },
            address: {
              type: 'object',
              description: 'Se devuelve tal cual se guarda.',
              properties: {
                line: { type: 'string', example: 'Calle 20 #7-45' },
                city: { type: 'string', example: 'Pereira' },
                state: { type: 'string' },
                country: { type: 'string' },
                reference: { type: 'string' },
              },
            },
            openingHours: {
              type: 'array',
              items: {
                type: 'object',
                required: ['weekday'],
                properties: {
                  weekday: { type: 'integer', minimum: 1, maximum: 7 },
                  slots: { type: 'array', items: { $ref: '#/components/schemas/OpeningSlot' } },
                },
              },
            },
            exceptions: {
              type: 'array',
              items: {
                type: 'object',
                required: ['date'],
                properties: {
                  date: { type: 'string', example: '2026-12-25' },
                  closed: { type: 'boolean' },
                  slots: { type: 'array', items: { $ref: '#/components/schemas/OpeningSlot' } },
                },
              },
            },
            rating: {
              type: 'object',
              description: 'De `places.metrics`; números crudos (el formato `4,7` es del front).',
              properties: {
                average: { type: 'number', example: 4.7 },
                total: { type: 'integer', example: 38 },
              },
            },
          },
        },
        PromotionLimit: {
          type: 'object',
          required: ['perDay', 'total'],
          properties: {
            perDay: { type: 'integer', minimum: 1, nullable: true, example: 20 },
            total: { type: 'integer', minimum: 1, nullable: true, example: 200 },
          },
        },
        PromotionBrief: {
          type: 'object',
          description: 'Promoción pública vigente de un lugar (contrato §8.0, T07).',
          required: ['_id', 'title', 'discountType', 'value', 'expiresAt', 'limit'],
          properties: {
            _id: {
              type: 'string',
              pattern: '^[0-9a-f]{24}$',
              example: '657000000000000000000001',
            },
            title: { type: 'string', example: '2x1 en café de origen' },
            discountType: {
              type: 'string',
              enum: ['percentage', 'amount', 'product', 'other'],
              example: 'percentage',
            },
            value: {
              type: 'number',
              nullable: true,
              description: 'Porcentaje o monto sin formato; null para product/other.',
              example: 50,
            },
            expiresAt: {
              type: 'string',
              format: 'date-time',
              example: '2026-12-31T23:59:59.000Z',
            },
            limit: { $ref: '#/components/schemas/PromotionLimit' },
          },
        },
        MerchantCoupon: {
          type: 'object',
          description: 'Cupón como lo ve el comerciante al validarlo (M07, mockups 29/30/39).',
          required: ['code', 'promotionTitle', 'status', 'issuedAt', 'expiresAt'],
          properties: {
            code: { type: 'string', pattern: '^[A-Z0-9]{6,16}$', example: 'CER7K4M29' },
            promotionTitle: { type: 'string', example: '10% en artesanías' },
            status: {
              type: 'string',
              enum: ['issued', 'redeemed', 'expired', 'voided'],
              example: 'issued',
            },
            issuedAt: { type: 'string', format: 'date-time', example: '2026-11-23T11:42:00.000Z' },
            expiresAt: { type: 'string', format: 'date-time', example: '2026-10-31T23:59:59.000Z' },
            redeemedAt: {
              type: 'string',
              format: 'date-time',
              nullable: true,
              example: null,
            },
          },
        },
        CouponRedemptionItem: {
          type: 'object',
          description: 'Fila de «Canjes recientes» (M07, mockups 30/39).',
          required: ['code', 'promotionTitle', 'status', 'at'],
          properties: {
            code: { type: 'string', example: 'CER7K4M29' },
            promotionTitle: { type: 'string', example: '10% en artesanías' },
            status: {
              type: 'string',
              enum: ['redeemed', 'expired', 'voided'],
              example: 'redeemed',
            },
            at: {
              type: 'string',
              format: 'date-time',
              description: 'El canje si lo hubo, si no el vencimiento.',
              example: '2026-11-23T10:58:00.000Z',
            },
          },
        },
        Pagination: {
          type: 'object',
          properties: {
            page: { type: 'integer', example: 1 },
            limit: { type: 'integer', example: 20 },
            total: { type: 'integer', example: 42 },
            totalPages: { type: 'integer', example: 3 },
          },
        },
        OpeningSlot: {
          type: 'object',
          required: ['opensAt', 'closesAt'],
          properties: {
            opensAt: { type: 'string', example: '09:00' },
            closesAt: { type: 'string', example: '17:00' },
          },
        },
        HeritageSiteInput: {
          type: 'object',
          description:
            'En la edición (PATCH) todos los campos son opcionales, pero debe enviarse al menos uno.',
          required: [
            'name',
            'shortDescription',
            'address',
            'location',
            'categoryIds',
            'openingHours',
            'averageVisitMinutes',
          ],
          properties: {
            name: { type: 'string', maxLength: 160, example: 'Puente del Humilladero' },
            shortDescription: { type: 'string', maxLength: 160 },
            culturalDescription: { type: 'string', maxLength: 5000 },
            address: {
              type: 'object',
              required: ['line', 'city'],
              properties: {
                line: { type: 'string', example: 'Calle 2 con Carrera 6' },
                city: { type: 'string', example: 'Popayán' },
                state: { type: 'string' },
                country: { type: 'string' },
                reference: { type: 'string' },
              },
            },
            location: {
              type: 'object',
              required: ['latitude', 'longitude'],
              properties: {
                latitude: { type: 'number', example: 2.4419 },
                longitude: { type: 'number', example: -76.6063 },
              },
            },
            categoryIds: { type: 'array', minItems: 1, items: { type: 'string' } },
            photos: {
              type: 'array',
              items: {
                type: 'object',
                required: ['url'],
                properties: {
                  url: { type: 'string', example: 'https://cdn.example.com/foto.jpg' },
                  alt: { type: 'string' },
                  sortOrder: { type: 'integer' },
                  credit: { type: 'string' },
                },
              },
            },
            openingHours: {
              type: 'array',
              description: 'weekday 1=lunes … 7=domingo; sin `slots` = cerrado',
              items: {
                type: 'object',
                required: ['weekday'],
                properties: {
                  weekday: { type: 'integer', minimum: 1, maximum: 7 },
                  slots: { type: 'array', items: { $ref: '#/components/schemas/OpeningSlot' } },
                },
              },
            },
            exceptions: {
              type: 'array',
              items: {
                type: 'object',
                required: ['date'],
                properties: {
                  date: { type: 'string', example: '2026-12-25' },
                  closed: { type: 'boolean' },
                  slots: { type: 'array', items: { $ref: '#/components/schemas/OpeningSlot' } },
                },
              },
            },
            averageVisitMinutes: { type: 'integer', minimum: 0, maximum: 600, example: 45 },
            contact: {
              type: 'object',
              nullable: true,
              properties: {
                phone: { type: 'string' },
                whatsapp: { type: 'string' },
                website: { type: 'string' },
              },
            },
            status: {
              type: 'string',
              enum: ['draft', 'published'],
              default: 'draft',
              description: 'Solo en el alta',
            },
          },
        },
        HeritageSite: {
          type: 'object',
          properties: {
            id: { type: 'string', example: '665f1c2e9b1d8a0012a4c3d1' },
            type: { type: 'string', enum: ['heritage'] },
            name: { type: 'string' },
            shortDescription: { type: 'string' },
            culturalDescription: { type: 'string', nullable: true },
            address: { type: 'object' },
            location: {
              type: 'object',
              properties: { latitude: { type: 'number' }, longitude: { type: 'number' } },
            },
            categoryIds: { type: 'array', items: { type: 'string' } },
            photos: { type: 'array', items: { type: 'object' } },
            openingHours: { type: 'array', items: { type: 'object' } },
            exceptions: { type: 'array', items: { type: 'object' } },
            averageVisitMinutes: { type: 'integer' },
            contact: { type: 'object', nullable: true },
            status: { type: 'string', enum: ['draft', 'published', 'paused', 'archived'] },
            publishedAt: { type: 'string', format: 'date-time', nullable: true },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        ItineraryStop: {
          type: 'object',
          properties: {
            sortOrder: { type: 'integer', example: 1 },
            placeId: { type: 'string' },
            name: { type: 'string' },
            location: {
              type: 'object',
              properties: { latitude: { type: 'number' }, longitude: { type: 'number' } },
            },
            categoryIds: { type: 'array', items: { type: 'string' } },
            categories: {
              type: 'array',
              description: 'Las mismas categorías de categoryIds, con su nombre',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  name: { type: 'string', example: 'Museos' },
                },
              },
            },
            arrivalTime: { type: 'string', nullable: true, example: '10:35' },
            durationMinutes: { type: 'integer', description: 'Tiempo de visita' },
            travelMinutes: { type: 'integer', description: 'Traslado desde la parada anterior' },
            distanceM: { type: 'integer', description: 'Distancia desde la parada anterior' },
          },
        },
        StopDirections: {
          type: 'object',
          properties: {
            placeId: { type: 'string' },
            name: { type: 'string' },
            destination: {
              type: 'object',
              properties: { latitude: { type: 'number' }, longitude: { type: 'number' } },
            },
            previous: {
              type: 'object',
              nullable: true,
              description: 'Parada anterior u origen del plan; null en la primera sin origen',
              properties: { latitude: { type: 'number' }, longitude: { type: 'number' } },
            },
            links: {
              type: 'object',
              properties: {
                googleMaps: {
                  type: 'string',
                  example:
                    'https://www.google.com/maps/dir/?api=1&destination=4.8143,-75.6946&travelmode=walking',
                },
                waze: { type: 'string', example: 'https://waze.com/ul?ll=4.8143,-75.6946&navigate=yes' },
                appleMaps: {
                  type: 'string',
                  example: 'https://maps.apple.com/?daddr=4.8143,-75.6946&dirflg=w',
                },
              },
            },
          },
        },
        ItinerarySuggestionParameters: {
          type: 'object',
          required: ['date', 'startTime', 'endTime', 'interests'],
          properties: {
            date: {
              type: 'string',
              format: 'date',
              description: 'Día actual calculado por el servidor en America/Bogota',
              example: '2026-11-18',
            },
            startTime: { type: 'string', example: '10:00' },
            endTime: { type: 'string', example: '16:00' },
            interests: { type: 'array', items: { type: 'string' } },
            originLocation: {
              type: 'object',
              required: ['latitude', 'longitude'],
              properties: {
                latitude: { type: 'number', example: 4.8143 },
                longitude: { type: 'number', example: -75.6946 },
              },
            },
          },
        },
        ItinerarySuggestionTotals: {
          type: 'object',
          required: ['stops', 'distanceM', 'durationMinutes', 'travelMinutes'],
          properties: {
            stops: { type: 'integer', minimum: 1, maximum: 10 },
            distanceM: { type: 'integer', minimum: 0 },
            durationMinutes: { type: 'integer', minimum: 0 },
            travelMinutes: { type: 'integer', minimum: 0 },
          },
        },
        ItinerarySuggestionOption: {
          type: 'object',
          required: ['key', 'label', 'summary', 'quietPlacesCount', 'totals', 'stops'],
          properties: {
            key: { type: 'string', enum: ['A', 'B'] },
            label: { type: 'string' },
            summary: { type: 'string' },
            quietPlacesCount: { type: 'integer', minimum: 0 },
            totals: { $ref: '#/components/schemas/ItinerarySuggestionTotals' },
            stops: {
              type: 'array',
              minItems: 1,
              maxItems: 10,
              items: { $ref: '#/components/schemas/ItineraryStop' },
            },
          },
        },
        ItinerarySuggestion: {
          type: 'object',
          required: ['parameters', 'options'],
          properties: {
            parameters: { $ref: '#/components/schemas/ItinerarySuggestionParameters' },
            options: {
              type: 'array',
              minItems: 2,
              maxItems: 2,
              items: { $ref: '#/components/schemas/ItinerarySuggestionOption' },
            },
          },
        },
        Itinerary: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            clientId: { type: 'string' },
            title: { type: 'string', nullable: true, maxLength: 80, example: 'Centro histórico' },
            status: { type: 'string', enum: ['active', 'saved', 'completed', 'archived'] },
            parameters: {
              type: 'object',
              properties: {
                timezone: { type: 'string', nullable: true },
                date: { type: 'string', example: '2026-12-05' },
                startTime: { type: 'string', example: '10:00' },
                endTime: { type: 'string', example: '16:00' },
                durationMinutes: { type: 'integer' },
                interests: { type: 'array', items: { type: 'string' } },
                originLocation: { type: 'object', nullable: true },
                maxRadiusM: { type: 'integer', nullable: true },
              },
            },
            stops: { type: 'array', items: { $ref: '#/components/schemas/ItineraryStop' } },
            totals: {
              type: 'object',
              properties: {
                stops: { type: 'integer' },
                distanceM: { type: 'integer' },
                durationMinutes: { type: 'integer' },
                travelMinutes: { type: 'integer' },
                calculatedAt: { type: 'string', format: 'date-time' },
              },
            },
            optimizedByTsp: {
              type: 'boolean',
              description: 'true solo si el orden actual lo calculó POST /itineraries/{id}/optimize',
            },
            optimizedAt: { type: 'string', format: 'date-time', nullable: true },
            savedAt: { type: 'string', format: 'date-time', nullable: true },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        ItinerarySummary: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            clientId: { type: 'string' },
            title: { type: 'string', nullable: true, maxLength: 80, example: 'Centro histórico' },
            date: { type: 'string', example: '2026-12-05' },
            startTime: { type: 'string', example: '10:00' },
            endTime: { type: 'string', example: '16:00' },
            stops: { type: 'integer' },
            durationMinutes: { type: 'integer' },
            distanceM: { type: 'integer' },
            savedAt: { type: 'string', format: 'date-time', nullable: true },
          },
        },
        ReplacementCandidate: {
          type: 'object',
          properties: {
            placeId: { type: 'string' },
            name: { type: 'string' },
            location: {
              type: 'object',
              properties: { latitude: { type: 'number' }, longitude: { type: 'number' } },
            },
            categoryIds: { type: 'array', items: { type: 'string' } },
            averageVisitMinutes: { type: 'integer' },
            distanceM: { type: 'integer', description: 'Distancia a la parada reemplazada' },
          },
        },
        ErrorResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            error: {
              type: 'object',
              properties: {
                code: { type: 'string', example: 'VALIDATION_ERROR' },
                message: { type: 'string', example: 'Datos de entrada inválidos' },
                details: { type: 'object', nullable: true },
              },
            },
          },
        },
      },
    },
  },
  apis: [modulesGlob],
});
