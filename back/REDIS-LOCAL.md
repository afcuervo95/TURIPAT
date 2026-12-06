# Redis local para TURIPAT-BACK

- **Revisión:** 2026-11-19
- **Uso:** Redis opcional como caché de lecturas. MongoDB sigue siendo la fuente de verdad; Redis puede empezar vacío.

## 1. Puerto configurado

El backend está configurado en `TURIPAT-BACK/.env` y `.env.example` para usar:

```env
REDIS_URL=redis://127.0.0.1:6380
```

Se usa **6380 en el host** porque el 6379 ya está ocupado. Dentro del contenedor, Redis conserva su puerto normal, **6379**:

```text
backend / VS Code ── 127.0.0.1:6380 ──► contenedor Redis:6379
```

`.env` está ignorado por Git: no lo subas al repositorio ni compartas sus otras variables.

## 2. Requisitos

- Docker Desktop instalado y en ejecución, o una instancia Redis accesible por red.
- Para que el backend lea `.env`, ejecútalo desde `TURIPAT-BACK` (`npm run dev` o `npm start`). Reinícialo después de modificar variables de entorno.

## 3. Crear e iniciar Redis con Docker

En PowerShell, ejecuta el comando **en una sola línea**:

```powershell
docker run -d --name turipat-redis --restart unless-stopped -p 127.0.0.1:6380:6379 redis:7-alpine
```

La publicación limitada a `127.0.0.1` deja el servicio accesible desde este equipo, no desde otras máquinas de la red.

Si Docker indica que el contenedor `turipat-redis` ya existe, inícialo en vez de crear otro:

```powershell
docker start turipat-redis
```

Si 6380 también está ocupado, escoge otro puerto host —por ejemplo 6381—, cambia la publicación a `127.0.0.1:6381:6379` y actualiza `REDIS_URL` a `redis://127.0.0.1:6381` en `.env` y `.env.example`.

## 4. Comprobar Redis

Comprueba que Docker ejecuta el contenedor:

```powershell
docker ps --filter name=turipat-redis
```

Comprueba la respuesta del servidor:

```powershell
docker exec -it turipat-redis redis-cli ping
```

Resultado esperado:

```text
PONG
```

Una instancia recién iniciada puede estar vacía. No necesita seed ni datos iniciales; la primera lectura cacheada crea las claves.

## 5. Conectar el backend

1. Confirma que `.env` contiene `REDIS_URL=redis://127.0.0.1:6380`.
2. Desde `TURIPAT-BACK`, arranca o reinicia la API:

   ```powershell
   npm run dev
   ```

3. Si conecta, el log muestra `Conexión con Redis establecida`. Si `REDIS_URL` falta, la caché queda deshabilitada. Si Redis no responde, el backend continúa y los GET consultan MongoDB.

## 6. Conectar la extensión de Redis en VS Code

En el perfil de conexión de la extensión, configura:

| Campo         | Valor                  |
| ------------- | ---------------------- |
| Host          | `127.0.0.1`            |
| Puerto        | `6380`                 |
| Usuario       | vacío / predeterminado |
| Contraseña    | vacía                  |
| TLS/SSL       | desactivado            |
| Base de datos | `0`                    |

Si la extensión acepta una URL, usa `redis://127.0.0.1:6380`. Si VS Code o el backend corren dentro de WSL, un Dev Container o una máquina remota, `127.0.0.1` puede apuntar a ese entorno y no al host; configura el host o el reenvío de puertos correspondiente.

## 7. Probar la caché inicial de categorías

`GET /api/v1/categories` requiere que MongoDB esté disponible. Haz la primera petición para que el backend consulte MongoDB y guarde el resultado:

```powershell
Invoke-RestMethod -Uri 'http://localhost:3000/api/v1/categories'
```

El endpoint también admite el filtro:

```powershell
Invoke-RestMethod -Uri 'http://localhost:3000/api/v1/categories?appliesTo=heritage'
```

La clave se crea en el primer miss. Las claves actuales son:

```text
turipat:catalog:active-categories:v1:all
turipat:catalog:active-categories:v1:heritage
turipat:catalog:active-categories:v1:business
```

Puedes inspeccionarlas en VS Code o listar el namespace desde Docker:

```powershell
docker exec -it turipat-redis redis-cli SCAN 0 MATCH 'turipat:catalog:active-categories:v1:*' COUNT 100
```

El TTL actual es de 600 segundos. Crear o editar una categoría invalida estas variantes; el siguiente GET vuelve a cargarlas desde MongoDB.

## 8. Problemas frecuentes

| Síntoma                                               | Revisión                                                                                                                                                  |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `REDIS_URL no configurada; caché Redis deshabilitada` | Comprueba la variable en `TURIPAT-BACK/.env` y reinicia el backend desde esa carpeta.                                                                     |
| `ECONNREFUSED` o Redis no aparece listo               | Comprueba `docker ps`, ejecuta `redis-cli ping` y confirma la publicación `6380:6379`.                                                                    |
| `docker: invalid reference format`                    | Usa el comando de una sola línea de §3. En PowerShell, el acento grave de continuación debe ser el último carácter de la línea; es más sencillo omitirlo. |
| La lista aparece vacía en VS Code                     | Ejecuta primero el GET; un Redis vacío es normal hasta que un endpoint llene la caché.                                                                    |
| El backend está en un contenedor                      | `127.0.0.1` dentro del contenedor apunta al propio backend. Usa una red Docker compartida y el nombre de servicio de Redis como host.                     |

No uses `FLUSHALL` para limpiar esta caché: borraría datos de todas las aplicaciones que compartan la instancia. Para una prueba manual, borra solo una clave concreta de §7, por ejemplo `turipat:catalog:active-categories:v1:all`, o usa la invalidación que ejecutan los POST/PATCH de categorías.
