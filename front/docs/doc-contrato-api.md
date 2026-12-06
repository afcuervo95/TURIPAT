# Contrato API — TURIPAT (front ⇄ back)

> Regla del equipo: **contrato primero**. Este documento se acuerda antes de
> escribir código de integración. Los endpoints ya implementados en el back
> están marcados ✅; lo pendiente, ❌ (a confirmar con Kenier).

## 1. Endpoints por vista del front

### T05 · Itinerario y mapa (Mockup 08)
| Endpoint | Uso en la vista | Estado |
|---|---|---|
| `GET /itineraries/:id` | Resumen + paradas (orden, coordenadas, tiempos, distancias) para la lista y el mapa | ✅ |
| `PUT /itineraries/:id/stops/order` | Reordenar paradas (RF-07 · arrastre de tarjetas) | ✅ |
| `POST /itineraries` | Guardar/crear itinerario (RF-08 · «Optimizar ruta» llega aparte) | ✅ |

### T06 · Eliminar y reemplazar (Mockup 09)
| Endpoint | Uso en la vista | Estado |
|---|---|---|
| `DELETE /itineraries/:id/stops/:placeId` | Quitar parada (botón ✕) | ✅ |
| `GET /itineraries/:id/stops/:placeId/replacements` | Lugar sugerido de la hoja de reemplazo | ✅ |
| `POST /itineraries/:id/stops/:placeId/replace` | «Sí, agregarlo» | ✅ |

### T12 · Mis itinerarios (Mockup 16)
| Endpoint | Uso en la vista | Estado |
|---|---|---|
| `GET /itineraries` | Lista de tarjetas de itinerario | ✅ |
| `DELETE /itineraries/:id` | Eliminar itinerario (confirmación pendiente en front) | ❌ existe (TP-93) ✅ |

### A01 · Catálogo de categorías (Mockups 41–43)
| Endpoint | Uso en la vista | Estado |
|---|---|---|
| `GET /admin/categories` | Filas de la tabla (nombre, lugares, estado) | ✅ |
| `GET /categories` | Categorías públicas (chips de A02 y comercios) | ✅ |
| `POST /admin/categories` | «Crear categoría» | ✅ |
| `PATCH /admin/categories/:id` | Editar y activar/desactivar | ✅ |

### A02 · Sitios patrimoniales (Mockups 44–46)
| Endpoint | Uso en la vista | Estado |
|---|---|---|
| `GET /admin/heritage-sites` | Lista de sitios (nombre, categorías, tiempo, estado) | ✅ |
| `GET /admin/heritage-sites/:id` | Formulario «Editar sitio» | ✅ |
| `POST /admin/heritage-sites` | Botón «Nuevo» | ✅ |
| `PATCH /admin/heritage-sites/:id` | «Guardar cambios» | ✅ |
| `POST /admin/heritage-sites/:id/publish` / `unpublish` | «Publicar» / «Despublicar» | ✅ |

### M03 · Resumen del comercio (Mockups 21, 22 y móvil)
| Endpoint | Uso en la vista | Estado |
|---|---|---|
| `GET /merchant/dashboard` | Hero, 4 cifras, «Visitas por día» y «Primeros pasos» (últimos 7 días, America/Bogota) | ✅ |

Respuesta: `business { name, placeId | null }`, `today`, `summary { visits, couponsRedeemed, redemptionRate, activePromotions, promotionsAtLimitToday, ratingAverage, ratingCount }`, `visitsByDay[7] { date, weekday 1–7, visits }` (el más antiguo primero) y `onboarding { completed, total, steps[5] { id, label, done } }`. Solo cifras anónimas y consolidadas (RF-21). Un comercio sin local recibe ceros y `placeId: null`. El paso «Imprimir tu código QR» se marca al descargar el cartel (`GET /merchant/place/qr/poster`).

### M05 · Código QR del local (Mockups 25 y 26)
| Endpoint | Uso en la vista | Estado |
|---|---|---|
| `GET /merchant/place` | Nombre y «ID del local» (`shortCode`) de la tarjeta; 404 si todavía no registró su local | ✅ |
| `GET /merchant/place/qr` | Vista previa y botón «Descargar PNG» (binario `image/png`, 2000 × 2000, sin sobre `{ success, data }`) | ✅ |
| `GET /merchant/place/qr/poster` | Botón «PDF para imprimir» (binario `application/pdf`, A4); al descargarlo marca `qr.printedAt` | ✅ |
| `POST /merchant/place/qr/regenerate` | Sin uso en el front: el mockup no tiene botón para regenerar | — |

`shortCode` es el «ID del local» (ej. `CER-0042`): 3 letras de la primera categoría + 4 dígitos derivados del id del lugar. Lo calcula el back, no se guarda y no sirve para buscar. El QR codifica `API_PUBLIC_URL/q/<token>`, que redirige a la ficha pública `/place/:id` del front (`PLACE_PUBLIC_URL`). Los errores de las descargas binarias llegan con el mensaje genérico del `errorInterceptor` (el cuerpo es un blob).

### Sesión (ya integrada por el módulo de comercio)
| Endpoint | Uso | Estado |
|---|---|---|
| `POST /auth/login` · `POST /auth/refresh` · `POST /auth/logout` · `POST /auth/merchants` | Login y sesión (admin usa el mismo mecanismo) | ✅ |

### M04 · Mi negocio — perfil del local (Mockups 23/24/36)

| Endpoint | Uso | Estado |
|---|---|---|
| `GET /merchant/place` | Cargar el perfil: nombre, dirección, horario, tiempo de visita, categorías, GPS, historia y fotos | ✅ existe |
| `PATCH /merchant/place` | «Guardar cambios» (body parcial, al menos un campo) | ✅ existe |
| `POST /merchant/place/photos` (multipart, campo `photo`) | Agregar fotografía (JPEG/PNG/WEBP ≤ 5 MB, máx. 8) | ✅ existe |
| `DELETE /merchant/place/photos` (body `{ url }`) | Quitar fotografía | ✅ existe |
| `PUT /merchant/place/photos/order` | Reordenar fotografías | ✅ existe |
| `GET /categories?appliesTo=business` | Chips de «Categorías del lugar» | ✅ existe |

- Body de `PATCH /merchant/place` (todo opcional): `name`, `shortDescription`, `culturalDescription`
  (historia, máx. 600 — el contador del mockup), `address { line, city, state?, country?, reference? }`,
  `location { latitude, longitude }`, `categoryIds[]`, `openingHours[]`, `exceptions[]`,
  `averageVisitMinutes` (0–600), `contact`.
- Sin `photos` ni `status` en el PATCH: las fotos van por sus endpoints y el estado no se cambia aquí.

### M07 · Canjear cupón en caja (Mockups 29/30/39)

| Endpoint | Uso | Estado |
|---|---|---|
| `POST /merchant/coupons/validate` `{ code }` | Validar el código que muestra el turista | 🆕 por crear |
| `POST /merchant/coupons/redeem` `{ code, channel? }` | «Marcar como redimido» (`channel`: `manual` \| `scan`) | 🆕 por crear |
| `GET /merchant/coupons/redemptions?limit=10` | «Canjes recientes» | 🆕 por crear |

- Respuesta de `validate` (200): `{ valid: true, coupon: { code, promotionTitle, status, issuedAt, expiresAt } }`.
- Errores de negocio (`{ success: false, error: { code, message } }`):
  `NOT_FOUND` (404) «No encontramos ese código» · `FORBIDDEN` (403) «Este cupón no es de este local» ·
  `COUPON_REDEEMED` (409) «Este cupón ya fue redimido» · `COUPON_EXPIRED` (422) «Este cupón ya venció» ·
  `COUPON_VOIDED` (422) «Este cupón fue anulado».
- El código se acepta dictado con guiones o espacios («CER-7K4M-29»): el back lo normaliza.
- Todos los endpoints de cupones: `authenticate` + `authorize('merchant')`; el local sale de
  `req.user.accountId` (dueño del `place`), igual que `/merchant/place`.
- La colección `coupons` ya existe validada en la BD (código `^[A-Z0-9]{6,16}$`, status
  `issued|redeemed|expired|voided`, `expiresAt`, `redeemedAt`, `redemptionChannel`).

## 2. Formas de datos que consume el front

Derivadas de los modelos actuales (`src/app/features/**/models/*.model.ts`):

- **Itinerario**: `title`, `totalMinutes`, `totalMeters`, `stopCount`, `pendingCount`
- **Parada**: `id`, `name`, `lat`, `lng`, `visitMinutes`, `distanceMeters`, `quiet` (lugar tranquilo), `selected`
- **Sugerencia de reemplazo**: `name`, `category`, `distanceMeters`, `visitMinutes`, `openNow`
- **Categoría (admin)**: `id`, `name`, `places` (conteo), `active`, `icon`
- **Sitio patrimonial**: `id`, `name`, `categories[]`, `visitMinutes`, `schedule`, `lat`, `lng`, `description`, `published`
- **Perfil del negocio (M04)**: `name`, `shortDescription`, `culturalDescription` (historia), `address { line, city }`, `location { latitude, longitude }`, `categoryIds[]`, `openingHours[]`, `averageVisitMinutes`, `photos[] { url, alt? }`
- **Cupón (M07)**: `code`, `promotionTitle`, `status` (`issued|redeemed|expired|voided`), `issuedAt`, `expiresAt`, `redeemedAt?`
- **Canje reciente (M07)**: `code`, `promotionTitle`, `redeemedAt`, `status` (badge «Redimido» / «Vencido»)

## 3. Puntos del contrato

### Cerrados (verificados en `TURIPAT-BACK` rama `main`, 18/11/2026)

1. **`DELETE /itineraries/:id`** (T12) ✅ existe (`feat(TP-93)`); borra con `deletedAt` (soft delete) y responde sin cuerpo.
2. **Título del itinerario** ✅ (`feat(TP-89)`): `title: string | null` opcional; el front muestra «Ruta del N» cuando falta.
3. **Reordenar paradas** ✅: `PUT /itineraries/:id/stops/order` con body `{ placeIds: string[] }` (igual que el front).
4. **Formato de coordenadas** ✅: las respuestas usan `location: { latitude, longitude }` por parada y candidato (el front ya lo consume así).

### Abiertos (con Kenier)

5. **`GET .../replacements`**: ahora responde `{ candidates: [...], message? }` (el front ya se adaptó), pero los candidatos **no traen el nombre de la categoría ni `openNow`**, que la hoja T06 muestra. Mientras tanto la hoja los oculta. ¿Se pueden agregar al candidato?
6. **«Lugar tranquilo» (`quiet`)**: `GET /itineraries/:id` no incluye el flag por parada (mockup 08, RF-25); solo aparece `quietPlacesCount` en `POST /itineraries/suggest` (TP-72). ¿De dónde debe salir «Lugar tranquilo» por parada?
7. **`PATCH /admin/categories/:id`**: confirmar la forma del body para editar y activar/desactivar (¿`active: boolean`?).
8. **Autenticación del admin**: los endpoints `/admin/*` exigen `authenticate` + `authorize('admin')` (JWT). ¿Es el mismo `POST /auth/login` con `role: admin` y el token va en `Authorization: Bearer ...`?
9. **`placesCount` de categorías**: el front muestra «N lugares» por categoría; ¿viene en `GET /admin/categories` o se calcula aparte? (el front usa 0 si falta).

### Cerrados — comerciante M04/M07 (23/11/2026, equipo nuestro: back + front)

10. **M04 existe en el back** ✅: `updateBusinessPlaceSchema` declara literalmente «los campos de la pantalla
    "Mi negocio" (mockups 23/24/36)» — incluye `storySchema` de 600 caracteres (el contador del mockup).
    Solo falta la vista.
11. **M07 lo construimos nosotros** ✅: la colección `coupons` ya está validada en la BD (código, status,
    `expiresAt`, `redeemedAt`, `redemptionChannel`); se implementan `validate` / `redeem` / `redemptions`
    sobre ella con las formas de esta sección.

## 4. Plan de integración (front)

1. Acordar este contrato (reunión corta con Kenier).
2. Por cada vista, crear `services/*.api.ts` con `HttpClient` (mismo patrón de
   `core/services/auth.api.ts` + `api.config.ts`), **detrás de las mismas
   interfaces** que hoy implementan los `*.demo.ts`.
3. Cambiar la fuente de datos por vista (demo → api) en PRs de integración
   separados de los PRs de las vistas.
4. La ruta por calles (OSRM) y los tiles del mapa siguen siendo externos al back.
