# Redis: endpoints candidatos y estándar de integración

- **Proyecto:** TURIPAT-BACK
- **Revisión:** 2026-11-19
- **Fuente de datos:** MongoDB sigue siendo la fuente de verdad. Redis solo guarda respuestas reconstruibles.

## 1. Estado y alcance

Redis está configurado como caché opcional. Si no está disponible, el backend debe seguir respondiendo desde MongoDB. Esta guía separa lo ya integrado de las siguientes opciones; no significa que todos los endpoints de la lista ya usen Redis.

| Prioridad       | Endpoint                     | Estado                        |           TTL inicial recomendado |
| --------------- | ---------------------------- | ----------------------------- | --------------------------------: |
| Alta            | `GET /categories`            | **Integrado**; véase §2       |                             600 s |
| Alta            | `GET /places/:id`            | Propuesto                     |                          60–300 s |
| Alta            | `GET /promotions?placeId=`   | Propuesto                     | 15–60 s, limitado por la vigencia |
| Media           | `GET /places` **sin `near`** | Propuesto; medir antes        |                           15–30 s |
| Baja / opcional | `GET /admin/heritage-sites`  | Propuesto si crece el volumen |                           30–60 s |

Los TTL son valores iniciales para probar, no requisitos inmutables. Deben ajustarse con mediciones de uso y consistencia.

## 2. Integración actual: `GET /categories`

El endpoint público devuelve categorías activas ordenadas. La consulta admite el filtro opcional `appliesTo` (`heritage` o `business`).

| Aspecto                 | Decisión                                                                                     |
| ----------------------- | -------------------------------------------------------------------------------------------- |
| Claves                  | `turipat:catalog:active-categories:v1:all`, `...:heritage`, `...:business`                   |
| TTL                     | 600 segundos                                                                                 |
| Lectura                 | Hit: devuelve el DTO cacheado. Miss o error Redis: consulta MongoDB.                         |
| Escritura en caché      | Tras consultar MongoDB, guarda el DTO serializado con TTL.                                   |
| Invalidación            | Tras crear o editar una categoría, borra las tres variantes públicas conocidas.              |
| `GET /admin/categories` | No se cachea; incluye categorías inactivas y es una consulta administrativa de poco tráfico. |

Las fechas `createdAt` y `updatedAt` se almacenan como ISO en JSON y se rehidratan a `Date` al leer la caché. Una lista vacía también es un resultado cacheable.

## 3. Endpoints propuestos

### 3.1 `GET /places/:id` — prioridad alta

- **Clave sugerida:** `turipat:public:places:v1:<placeId>`.
- **TTL inicial:** 60–300 segundos.
- Cachear solo la respuesta pública ya proyectada, nunca el documento Mongo completo.
- Invalidar después de cambios que afecten los campos de la ficha actual: nombre, categorías, dirección, horarios, excepciones o métricas, además de publicación/despublicación. Si una futura rebanada incorpora fotos al DTO, sus cambios también deberán invalidar la entrada.
- Respetar el filtro público: un lugar no publicado o borrado no debe servirse desde una entrada antigua.

### 3.2 `GET /promotions?placeId=<id>` — prioridad alta

- **Clave sugerida:** `turipat:public:promotions:v1:<placeId>`.
- **TTL inicial:** 15–60 segundos; nunca debe sobrepasar la próxima activación o vencimiento que afecte el resultado.
- Invalidar al crear, editar, activar o pausar una promoción del lugar cuando esas escrituras se implementen.
- Cachear únicamente promociones activas y vigentes. No incluir códigos de cupón ni información privada del dueño.

### 3.3 `GET /places` sin `near` — prioridad media

- **Clave sugerida:** `turipat:public:places:list:v1:<page>:<limit>` más cualquier filtro que se añada al contrato.
- **TTL inicial:** 15–30 segundos, porque el orden depende de popularidad.
- Invalidar o dejar caducar al cambiar publicación, contenido visible o métricas de popularidad.
- No aplicar inicialmente a `GET /places?near=...`: las coordenadas exactas producen claves de alta cardinalidad, la respuesta incluye distancias calculadas y la ubicación requiere especial cuidado. MongoDB ya usa `$geoNear` con índice `2dsphere`.

### 3.4 `GET /admin/heritage-sites` — prioridad baja/opcional

- Considerarlo solo si el catálogo crece o las mediciones muestran consultas repetidas.
- La clave debe incluir `page`, `limit` y `status`; TTL inicial de 30–60 segundos.
- Invalidar después de crear, editar, publicar o despublicar sitios patrimoniales.
- Mantener `authenticate` y `authorize('admin')` antes de acceder al servicio; Redis no sustituye la autorización.

## 4. Patrón estándar para integrar un GET

La integración se hace en el **service**, no en routes ni controllers. Cada endpoint conserva su contrato y su consulta Mongo como fuente de verdad.

```ts
const cacheKey = /* clave estable que incluya los filtros relevantes */;
const cached = await getCacheJson<CachedDto[]>(cacheKey);

if (cached !== null) {
  return restoreCachedValues(cached);
}

const result = await readFromMongoAndBuildDto();
await setCacheJson(cacheKey, prepareForJson(result), ttlSeconds);
return result;
```

Reglas:

1. **Miss/error Redis = consultar MongoDB.** La indisponibilidad de Redis no debe convertir un GET correcto en error HTTP.
2. **Cachear DTOs públicos**, no documentos completos ni datos personales, tokens o credenciales.
3. **Claves explícitas y normalizadas:** incluir los filtros que cambian la respuesta; no incluir correos, tokens ni coordenadas exactas.
4. **Invalidar después de confirmar la escritura en MongoDB**, desde el service dueño de los datos. Una invalidación fallida no debe deshacer una escritura ya confirmada; el TTL limita la antigüedad.
5. Para un conjunto pequeño de variantes, borrar las claves exactas como hace `GET /categories`. No usar `KEYS` ni barridos globales para invalidar.
6. Al cachear objetos con `Date`, serializar a ISO y rehidratar si el tipo del service requiere `Date`.
7. Versionar las claves (`v1`) cuando cambie la forma del DTO o la semántica de la caché.
8. No cachear respuestas personalizadas (`GET /itineraries`, `GET /merchant/place`) como si fueran públicas. Una caché privada por actor requeriría una decisión aparte.

## 5. Pruebas requeridas al añadir otro endpoint

- Miss: consulta MongoDB, devuelve el DTO esperado y escribe con el TTL correcto.
- Hit: devuelve la respuesta cacheada sin repetir la consulta a MongoDB.
- Claves distintas para filtros distintos; por ejemplo, `all` y `appliesTo=heritage`.
- Invalidación tras cada escritura que afecte la respuesta.
- Redis desconectado, errores Redis o JSON corrupto: el GET sigue respondiendo desde MongoDB.
- Entradas vacías y campos serializados (incluidas fechas) mantienen la misma respuesta HTTP que el camino sin caché.

Las pruebas unitarias pueden usar un cliente falso; no deben exigir una instancia Redis local. La comprobación de conexión real se documenta en [REDIS-LOCAL.md](REDIS-LOCAL.md).
