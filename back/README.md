# TURIPAT-BACK

Backend REST del **Ecosistema Inteligente para Turismo Patrimonial (TURIPAT)**. Sirve a la PWA ([TURIPAT-FRONT](../TURIPAT-FRONT)) y expone la lógica de turistas, comerciantes locales, itinerarios y el motor inteligente de rutas.

> MongoDB es la fuente de verdad. Redis es opcional y se usa como caché de lecturas.

## Requisitos

| Herramienta | Versión                                     |
| ----------- | ------------------------------------------- |
| Node.js     | **≥ 22** (recomendado **24**, ver `.nvmrc`) |
| npm         | ≥ 10                                        |
| MongoDB     | Obligatoria; `MONGODB_URI` en `.env`          |
| Redis       | Opcional; caché deshabilitada si no conecta   |

Con [nvm](https://github.com/nvm-sh/nvm) / nvm-windows: `nvm install 24 && nvm use 24`.

## Puesta en marcha

```bash
npm install
cp .env.example .env      # en PowerShell: Copy-Item .env.example .env
npm run dev
```

- API: http://localhost:3000/api/v1
- Health check: http://localhost:3000/api/v1/health
- Swagger UI: http://localhost:3000/api-docs

## Compilar y ejecutar en producción

```bash
npm run build     # transpila src/ a dist/
npm start         # ejecuta dist/server.js
```

## Scripts

| Script                            | Descripción                              |
| --------------------------------- | ---------------------------------------- |
| `npm run dev`                     | Servidor en desarrollo con recarga (tsx) |
| `npm run build`                   | Compila TypeScript a `dist/`             |
| `npm start`                       | Ejecuta la versión compilada             |
| `npm run typecheck`               | Verifica tipos sin generar archivos      |
| `npm run lint` / `lint:fix`       | Analiza (y corrige) con ESLint           |
| `npm run format` / `format:check` | Formatea / verifica con Prettier         |
| `npm test` / `npm run test:watch` | Pruebas con Vitest + Supertest           |

## Variables de entorno

Definidas y validadas en [src/config/env.ts](src/config/env.ts). Plantilla en [.env.example](.env.example).

Guías de Redis: [endpoints candidatos y patrón de integración](REDIS-CACHE-ENDPOINTS.md) · [configuración local](REDIS-LOCAL.md).

| Variable        | Por defecto             | Descripción                                        |
| --------------- | ----------------------- | -------------------------------------------------- |
| `NODE_ENV`      | `development`           | `development`, `test` o `production`               |
| `PORT`          | `3000`                  | Puerto HTTP                                        |
| `API_PREFIX`    | `/api/v1`               | Prefijo de todas las rutas de la API               |
| `CORS_ORIGINS`  | `http://localhost:4200` | Orígenes permitidos, separados por coma            |
| `MONGODB_URI`   | —                       | Cadena de conexión a MongoDB, con el nombre de la base |
| `REDIS_URL`     | —                       | URL opcional de Redis; si falta o Redis no responde, la caché se omite |
| `JWT_SECRET`    | —                       | Firma de los access tokens JWT (mínimo 32 caracteres) |
| `JWT_EXPIRES_IN`| `1h`                    | Vigencia del access token: número + `s`/`m`/`h`/`d` |

## Estructura

```
src/
├─ server.ts · app.ts · routes.ts
├─ config/        # env, MongoDB, Redis, swagger
├─ common/        # cache, errors, middlewares, utils, types
└─ modules/       # un directorio por dominio (routes/controller/service/model/schema/test)
```

Detalle completo, convenciones y flujo para añadir módulos: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Para trabajar con Claude Code

[CLAUDE.md](CLAUDE.md) contiene las reglas de estructura, buenas prácticas y contexto del negocio; Claude Code lo carga automáticamente en cada sesión dentro de este repositorio. Si cambias la arquitectura o las convenciones, actualiza ese archivo.

## Stack

Node.js · Express 5 · TypeScript · Zod · Redis opcional (caché) · MongoDB · swagger-jsdoc / swagger-ui-express · helmet · cors · morgan · Vitest · Supertest · ESLint · Prettier.
