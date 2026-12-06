# Arquitectura de TURIPAT-BACK

Documento de referencia de la estructura y las decisiones del backend. Las reglas resumidas que se cargan en cada sesión de Claude están en [CLAUDE.md](../CLAUDE.md); aquí está el detalle.

## 1. Visión general

API REST en Node.js + Express 5 + TypeScript que sirve a la PWA de TURIPAT. Se organiza **por módulos de dominio** (feature-based): cada carpeta de `src/modules/` contiene todo lo necesario para un área funcional, siguiendo el patrón en capas `routes → controller → service → (modelo/BD)`.

```
Cliente (PWA Angular)
      │  HTTP/JSON
      ▼
 app.ts ── helmet · cors · json · morgan ──► routes.ts ──► <modulo>.routes
                                                              │ validate(Zod)
                                                              ▼
                                                        <modulo>.controller
                                                              │
                                                              ▼
                                                         <modulo>.service ──┬──► getCollection<T>() ──► MongoDB
                                                                            └──► common/cache ────────► Redis (opcional)
      ▲
      └── notFoundHandler ─► errorHandler (formato de error uniforme)
```

El acceso a datos usa el **driver nativo** a través de `getCollection<T>()`; no hay modelos Mongoose. El esquema vive en Mongo como `$jsonSchema` (`src/database/schema/`) y la entrada se valida con Zod en el borde. Redis es una caché opcional: nunca reemplaza la persistencia de Mongo.

## 2. Árbol de carpetas

```
TURIPAT-BACK/
├─ CLAUDE.md                 # reglas cargadas automáticamente por Claude
├─ README.md                 # cómo instalar, compilar y ejecutar
├─ docs/ARCHITECTURE.md      # este documento
├─ .env.example              # plantilla de variables de entorno
├─ .nvmrc                    # versión de Node recomendada
├─ eslint.config.mjs · .prettierrc · .editorconfig
├─ tsconfig.json             # tipado (incluye tests) — usado por IDE y typecheck
├─ tsconfig.build.json       # build de producción (solo src, sin tests) → dist/
├─ vitest.config.mts
└─ src/
   ├─ server.ts              # listen + graceful shutdown
   ├─ app.ts                 # createApp()
   ├─ routes.ts              # monta los routers de cada módulo bajo API_PREFIX
   ├─ config/
   │  ├─ env.ts              # variables de entorno validadas con Zod
   │  ├─ database.ts         # conexión, desconexión y estado de Mongo
   │  ├─ redis.ts            # cliente opcional, conexión y estado de Redis
   │  └─ swagger.ts          # definición OpenAPI + búsqueda de anotaciones
   ├─ common/
   │  ├─ db/collection.ts    # getCollection<T>(): acceso tipado al driver nativo
   │  ├─ cache/cache.ts      # operaciones JSON best-effort con TTL
   │  ├─ errors/app-error.ts
   │  ├─ middlewares/        # validate · not-found · error-handler · authorize
   │  ├─ utils/              # logger · response
   │  └─ types/              # auth.ts · express.d.ts (req.user)
   ├─ database/
   │  ├─ schema/             # 12 colecciones: validador $jsonSchema + índices
   │  ├─ setup.ts            # npm run db:setup  (idempotente: collMod + createIndex)
   │  └─ verify.ts           # npm run db:verify (compara la base real con la definición)
   └─ modules/
      ├─ health/             # módulo de referencia (implementado)
      ├─ example/            # plantilla didáctica de CRUD (implementada)
      ├─ auth/               # carpetas reservadas: se pueblan desde health
      ├─ catalog/            # al arrancar la primera historia de cada módulo
      ├─ places/
      ├─ itineraries/
      │  └─ engine/          # motor: sin router ni colecciones propias
      ├─ checkins/
      ├─ promotions/
      └─ analytics/
```

## 3. Responsabilidad de cada archivo de un módulo

| Archivo                  | Hace                                                                             | No hace                         |
| ------------------------ | -------------------------------------------------------------------------------- | ------------------------------- |
| `<modulo>.routes.ts`     | Declara rutas, anotaciones `@openapi`, aplica `validate()` y middlewares de auth | Lógica de negocio               |
| `<modulo>.controller.ts` | Extrae datos de `req`, llama al service, responde con `sendSuccess`              | Reglas de negocio, acceso a BD  |
| `<modulo>.service.ts`    | Reglas de negocio, orquestación, lanza `AppError`                                | Conocer `req`/`res`             |
| `<modulo>.model.ts`      | Interfaces del dominio y tipos compartidos del módulo (sin `_id`, que lo añade `Stored<T>`) | Definir el esquema de la BD ni el modelo Mongoose |
| `<modulo>.schema.ts`     | Esquemas Zod de entrada y tipos inferidos                                        | Validar a mano en el controller |
| `<modulo>.test.ts`       | Tests de integración con Supertest sobre `createApp()` y unitarios del service   | Depender de servicios externos  |

## 4. Contratos transversales

**Respuesta exitosa**

```json
{ "success": true, "data": {} }
```

**Respuesta de error**

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Datos de entrada inválidos",
    "details": { "campo": ["mensaje"] }
  }
}
```

| Origen                                 | Status | `code`                                                       |
| -------------------------------------- | ------ | ------------------------------------------------------------ |
| Fallo de validación Zod                | 400    | `VALIDATION_ERROR`                                           |
| `AppError.badRequest`                  | 400    | `BAD_REQUEST`                                                |
| `AppError.unauthorized`                | 401    | `UNAUTHORIZED`                                               |
| `AppError.forbidden`                   | 403    | `FORBIDDEN`                                                  |
| `AppError.notFound` / ruta inexistente | 404    | `NOT_FOUND`                                                  |
| `AppError.conflict`                    | 409    | `CONFLICT`                                                   |
| `AppError.unprocessableEntity`         | 422    | Código de negocio específico (p. ej. `ROUTES_NOT_GENERATED`) |
| `AppError.serviceUnavailable`          | 503    | `SERVICE_UNAVAILABLE` (Mongo sin conexión)                   |
| Error no controlado                    | 500    | `INTERNAL_ERROR` (mensaje genérico en producción)            |

## 5. Swagger / OpenAPI

- `swagger-jsdoc` lee los bloques `@openapi` de `src/modules/**/*.routes.{ts,js}` (`.ts` en desarrollo, `.js` tras compilar).
- UI interactiva: `GET /api-docs` · especificación: `GET /api-docs.json`.
- Plantilla de anotación mínima:

```ts
/**
 * @openapi
 * /places/{id}:
 *   get:
 *     tags: [Places]
 *     summary: Obtiene un lugar por id
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Lugar encontrado }
 *       404:
 *         description: No encontrado
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ErrorResponse' }
 */
```

## 6. Estrategia de pruebas

- Tests junto al código (`*.test.ts`), ejecutados con Vitest.
- Integración: `request(createApp()).get(...)` con Supertest, sin levantar puerto.
- Los tests de esquema y de middlewares **no tocan MongoDB** (`database/schema/*.test.ts`, `createApp()` sin consultas).
- Un endpoint que consulta la base se prueba con **`mongodb-memory-server`**: `src/common/test/test-database.ts` levanta un Mongo en memoria, conecta mongoose y aplica el esquema real (`applyCollections`, en `src/database/apply-collections.ts`) con validadores e índices. Uso: `beforeAll(startTestDatabase)`, `afterAll(stopTestDatabase)`, `beforeEach(clearTestDatabase)`. **Nunca** se usa la base de desarrollo (Atlas). `src/common/test/auth-helpers.ts` (`bearerFor(rol)`) firma tokens JWT reales.
- La primera ejecución descarga el binario de MongoDB (tarda); las siguientes usan la caché.
- Turistas sin cuenta: `optionalAuthenticate` + `resolveActor` (`common/middlewares/optional-authenticate.ts`) dejan en `req.actor` la cuenta (Bearer) o el dispositivo anónimo (`X-Anonymous-Id`, UUID).

## 7. Estado de la implementación

**Hecho**

1. Conexión a MongoDB (`config/database.ts`), esquema declarativo de las 12 colecciones con `$jsonSchema` e índices (`database/schema/`), `npm run db:setup` y `npm run db:verify`.
2. Acceso a datos tipado (`common/db/collection.ts`), `authenticate` + `verifyAccessToken`/`signAccessToken` (`common/utils/token.ts`), `authorize(roles)` y `req.user` tipado (`common/types/`).
3. Módulos `health` (referencia) y `example` (didáctico).
4. `catalog` (TP-102): `GET /categories` (pública, activas), `GET /admin/categories`, `POST /categories`, `PATCH /categories/:id` (solo admin; el `code` es inmutable; desactivar no borra).
5. `places` (TP-99, parte admin): `/admin/heritage-sites` (alta, lista, ficha, edición, publish/unpublish, `DELETE` y fotos en `/:id/photos` y `/:id/photos/order`; solo admin). Despublicar = `archived` (reversible); eliminar = borrado lógico con `deletedAt`. Las fotos del admin y del comercio comparten la misma lógica (`PhotoTarget` en `places.service.ts`: MEDIA_DIR, 8 fotos de 5 MB, firma de imagen). `PUBLISHED_FILTER` en `places.service.ts` es el filtro que deben usar búsquedas y rutas.
6. `itineraries` (TP-89, TP-93): `POST /itineraries` (upsert por `clientId`), `PUT /itineraries/:id/stops/order`, `GET /itineraries` (historial paginado), `GET /itineraries/:id` y `DELETE /itineraries/:id` (borrado lógico con `deletedAt`; el `clientId` borrado no se reutiliza), `DELETE /itineraries/:id/stops/:placeId`, `GET .../replacements` y `POST .../replace` (TP-95; `engine/opening-hours.ts` decide si un lugar está abierto en la ventana), con cuenta (Bearer) o anónimo (`X-Anonymous-Id`). Cálculo de tiempos en `itineraries/engine/` (`recalculateStops`, 4,5 km/h a pie); nunca reordena.
 `itineraries` (TP-72/79, TP-89, TP-93, TP-95): `POST /itineraries/suggest` (público, genera exactamente dos opciones distintas sin persistir y valida la visita completa), `POST /itineraries` (upsert por `clientId`), `PUT /itineraries/:id/stops/order`, `POST /itineraries/:id/optimize` (TSP a pedido: `engine/optimize.ts`, Held-Karp y, si los horarios lo exigen, búsqueda exacta con poda que cede el event loop), `GET /itineraries` (historial paginado), `GET /itineraries/:id` (paradas con coordenadas, `categories` con nombre, tramos y totales), `DELETE /itineraries/:id` (borrado lógico con `deletedAt`; el `clientId` borrado no se reutiliza), `DELETE /itineraries/:id/stops/:placeId`, `GET .../replacements`, `POST .../replace` y `GET .../stops/:placeId/directions` (enlaces de Google Maps, Waze y Apple Maps). Las rutas guardadas usan cuenta (Bearer) o anónimo (`X-Anonymous-Id`). El motor usa `recalculateStops` (4,5 km/h a pie); solo `optimize` reordena, y cualquier edición manual deja `optimizedByTsp` en false. Apertura con `engine/opening-hours.ts`.
7. `promotions` (TP-67, primera rebanada): `GET /promotions?placeId=` lista promociones activas y vigentes, ordenadas por vencimiento; pública y sin datos internos. Crear/pausar promociones y los flujos de cupones siguen pendientes.

8. `analytics` (M03 · Resumen del comercio): `GET /merchant/dashboard` (solo comercio). Devuelve `business`, `today`, `summary` (visitas, cupones redimidos y su %, promociones activas y al límite hoy, calificación), `visitsByDay` (7 días, el más antiguo primero, con 0 en los vacíos) y `onboarding` (5 pasos). Agrega en vivo leyendo `checkins`, `coupons`, `promotions`, `promotionCounters` y `places`; no escribe `dailyMetrics`. Un comercio sin local recibe ceros y `business.placeId: null` (no un 409). El paso «Imprimir tu código QR» sale de `places.qr.printedAt`, que se fija al descargar `GET /merchant/place/qr/poster` y se borra con `POST /merchant/place/qr/regenerate`.

**Pendiente** — orden en `context/agente/doc-contrato-api.md` §13

1. `auth`: registro, login, refresh, logout y sesiones (`authenticate` y los helpers de token ya existen en `common/`).
2. `places`: `GET /places` y `GET /places/:id` (rebanada vertical de S0).
3. `catalog`, el resto de `itineraries` + `engine`, `checkins`, el resto de `analytics` (escritura de `dailyMetrics` y panel de analíticas) y los endpoints restantes de `promotions`; `POST /itineraries/suggest` y `GET /promotions?placeId=` ya están implementados.

## 8. Decisiones tomadas

| Decisión                           | Motivo                                                                        |
| ---------------------------------- | ----------------------------------------------------------------------------- |
| Módulos de dominio                 | Escala mejor con 26 RF agrupados por actor/área                               |
| CommonJS (`module: node16`)        | Sin fricción de extensiones `.js` en imports; compatible con Express/Mongoose |
| Express 5                          | Manejo nativo de errores async                                                |
| Zod + swagger-jsdoc                | Validación tipada y documentación junto a las rutas, enfoque común en Express |
| `createApp()` separado de `server` | Permite probar la app sin abrir un puerto                                     |
| Driver nativo (`getCollection<T>()`) | El esquema ya vive en Mongo como `$jsonSchema` y Zod valida en el borde; un modelo Mongoose sería una tercera definición que puede divergir |
| `$jsonSchema` declarativo          | Una sola definición del esquema, versionada y verificable con `db:verify`     |

## 9. Redis opcional para caché

- `REDIS_URL` es opcional y se valida en `config/env.ts`. Sin esta variable, Redis queda deshabilitado.
- El cliente se crea y conecta desde `config/redis.ts`; `server.ts` inicia la conexión y la cierra en el apagado ordenado. `createApp()` no abre conexiones ni tiene efectos laterales.
- `common/cache/cache.ts` ofrece `getCacheJson`, `setCacheJson` y `deleteCacheKey`. La capa comprueba que Redis esté listo, serializa valores JSON y exige TTL positivo para las escrituras.
- Es caché best-effort: ante Redis desconectado, error de lectura o error de escritura, se obtiene un miss o se omite la operación; el servicio debe continuar con MongoDB. `GET /categories` es el primer endpoint conectado: TTL de 10 minutos, una clave por `appliesTo` y invalidación al crear o editar categorías.
- MongoDB sigue siendo la fuente de verdad. Cachear solo DTOs que puedan reconstruirse desde Mongo; no guardar sesiones, refresh tokens, datos personales ni el documento completo de un usuario.
- Cada endpoint que adopte la caché deberá definir su clave, TTL e invalidación junto con sus escrituras. No usar `KEYS` ni barridos globales para invalidar.
