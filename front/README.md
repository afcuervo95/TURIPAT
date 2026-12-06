# TURIPAT-FRONT

Frontend del **Ecosistema Inteligente para Turismo Patrimonial**: una PWA mobile-first que actúa como conserje turístico inteligente. Genera itinerarios personalizados hacia negocios locales, talleres de artesanos, museos independientes y sitios históricos, para descentralizar el turismo.

Dos perfiles de usuario:

- **Turista:** acceso sin registro (QR o URL), configuración de rango horario, presupuesto e intereses, rutas sugeridas, edición con drag & drop, mapa, check-in por QR y cupones.
- **Comerciante / artesano:** registro con NIT, perfil cultural, QR del local, promociones, redención de cupones y analíticas de afluencia.

El backend vive en el repositorio **TURIPAT-BACK** (Node.js + MongoDB, autenticación JWT).

## Stack

| Tema | Tecnología |
| --- | --- |
| Framework | Angular 22 (standalone, zoneless, signals) |
| Estilos | Tailwind CSS v4 |
| PWA | `@angular/service-worker` |
| Tests | Vitest |
| Lenguaje | TypeScript estricto |

## Requisitos previos

- **Node.js** `^22.22.3`, `^24.15.0` o `>=26` (requisito de Angular CLI 22; desarrollado con Node 24.15)
- **npm** 8 o superior
- **Angular CLI** 22 (opcional global): `npm install -g @angular/cli`. Sin instalarlo funciona con `npx ng ...`.

## Primeros pasos

```bash
git clone https://github.com/xFranco10/TURIPAT-FRONT.git
cd TURIPAT-FRONT
npm install
npm start
```

La app queda en <http://localhost:4200/>. Por defecto apunta al backend en `http://localhost:3000/api` (ver [Entornos](#entornos)).

## Scripts

| Comando | Descripción |
| --- | --- |
| `npm start` | Servidor de desarrollo con recarga automática |
| `npm run build` | Build de producción en `dist/turipat-front` |
| `npm run watch` | Build de desarrollo en modo observación |
| `npm test` | Pruebas unitarias con Vitest |

## Compilar para producción

```bash
npm run build
```

Genera `dist/turipat-front/browser`. El **service worker solo se activa en el build de producción**. Para probar la PWA localmente:

```bash
npx http-server -p 8080 -c-1 dist/turipat-front/browser
```

Luego abre <http://localhost:8080> y revisa Lighthouse en Chrome DevTools. Para probar desde el celular, la cámara y el GPS requieren **HTTPS** (o `localhost`).

## Entornos

| Archivo | Uso | `apiUrl` | `useMocks` |
| --- | --- | --- | --- |
| `src/environments/environment.development.ts` | `npm start` / `npm run watch` | `http://localhost:3000/api/v1` | `false` |
| `src/environments/environment.ts` | `npm run build` (producción) | Actualizar antes de desplegar | `false` |

Angular reemplaza el archivo automáticamente según la configuración del build. Importa siempre `@env/environment`.

### Integración con el back (`TURIPAT-BACK`)

Con `useMocks: false` (valor por defecto en desarrollo) el front habla con el back real. Para correrlo:

1. En `TURIPAT-BACK`: copia `.env.example` a `.env`, completa `MONGODB_URI` y `JWT_SECRET`, y ejecuta `npm run dev` (puerto 3000, prefijo `/api/v1`). `CORS_ORIGINS` ya permite `http://localhost:4200`; si usas otro puerto del front, agrégalo.
2. En este repo: `npm start`.

Flujos ya integrados (servicio: `core/services/auth.api.ts`, estado: `auth.store.ts`):

| Pantalla | Endpoint | Notas |
| --- | --- | --- |
| M02 · Login del comercio | `POST /auth/login` | Un solo login para todos los roles: si la cuenta no es de comercio se rechaza y se cierra su sesión. Tras 5 intentos fallidos el back bloquea 15 min (429) y el aviso lo dice. |
| M01 · Registro del comercio | `POST /auth/merchants` | Envía `legalName`, `nit`, `contactEmail` (= correo), `email` y `password`; **sin `phone`** (opcional en el back, acordado) y sin dirección (el back no la recibe). Registra y abre sesión. |
| T11 · Crear cuenta del turista | `POST /auth/tourists` | El back exige `name`, por eso la pantalla trae el campo Nombre (el mockup no lo tiene). Registra, abre sesión y entra a `/explore`. Responsive: desde tableta se ve como el ingreso del comercio. |
| Iniciar sesión del turista | `POST /auth/login` | Ruta `/sign-in`, mismo diseño que crear cuenta. Mismo login del back: si la cuenta no es de turista se rechaza y se cierra su sesión sin navegar. Desde Perfil (visitante) y desde crear cuenta se llega a ella. |
| M03 · Resumen del comercio | `GET /merchant/dashboard` | `features/merchant/dashboard` (`DashboardApi` → `DashboardStore` → `DashboardPage`). Cifras, visitas por día y «Primeros pasos» de los últimos 7 días; todo anónimo (RF-21). Un comercio sin local ve ceros y el hero lo invita a registrarlo en «Mi negocio». Si el back falla muestra el error con «Reintentar». |
| M05 · Código QR del local | `GET /merchant/place`, `GET /merchant/place/qr`, `GET /merchant/place/qr/poster` | `features/merchant/qr` (`QrApi` → `QrStore` → `QrPage`). El QR y el ID del local (`shortCode`, ej. `CER-0042`) salen del back; el PNG que se ve es el mismo que se descarga (2000 × 2000). El cartel PDF se pide solo al pulsar «PDF para imprimir» y el back marca el QR como impreso (paso del Resumen). Sin local (404) ofrece ir a «Mi negocio». No hay botón de regenerar: el mockup no lo trae. |
| Sesión | `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` | El token de acceso se renueva solo ante un 401. Al abrir la app con sesión guardada se refresca el perfil con `/auth/me` y, si la cuenta quedó suspendida, se cierra. |

Los errores del back (`{ success: false, error: { code, message } }`) llegan a las pantallas ya traducidos como `ApiError` (`core/interceptors/error.interceptor.ts`). Sin inicio de sesión con Google (se descartó). El cierre de sesión depende del rol: el comercio vuelve a su ingreso y el turista se queda donde está (`AuthStore.logout(redirectTo?)`). Los tres puntos de «Cerrar sesión» (menú lateral, menú móvil del comercio y Perfil del turista) piden confirmación con un modal centrado: `await confirm.ask(LOGOUT_CONFIRMATION)` de `ConfirmService` (`core/services/confirm.ts`); el diálogo (`shared/ui/confirm-dialog`) lo dibuja una sola vez `App`. Para confirmar otra acción, usa `ConfirmService.ask({ title, message, confirmLabel, tone: 'danger' })`.

### Trabajar sin el back (`useMocks`)

Con `useMocks: true` (cámbialo a mano en `environment.development.ts`) el front corre solo: `AuthApi` se sustituye por `MockAuthApi` ([src/app/core/mocks/mock-auth.api.ts](src/app/core/mocks/mock-auth.api.ts)), que responde con la misma forma y los mismos errores que `/api/v1/auth`. Para volver al back real, deja `useMocks: false`; no hay que tocar pantallas. El mock replica el contrato del back (registro de comercio y de turista, login, refresh, logout y `/auth/me`).

Datos de prueba (solo con mocks):

| Comercio | Correo | Contraseña |
| --- | --- | --- |
| La Ceiba | `laceiba@correo.com` | `clave1234` |
| Administración (`/admin/login`) | `admin@turipat.co` | `clave1234` |

`DashboardApi` (Resumen del comercio, M03) se sustituye por `MockDashboardApi` ([src/app/features/merchant/dashboard/mocks/mock-dashboard.api.ts](src/app/features/merchant/dashboard/mocks/mock-dashboard.api.ts)): el comercio de prueba La Ceiba ve las cifras del mockup (165 visitas, 40 cupones, 2 promociones con 1 al límite, 4,7 con 38 calificaciones y 2 de 5 pasos); cualquier comercio que registres ve el estado vacío, como uno sin local.

`QrApi` (Código QR, M05) se sustituye por `MockQrApi` ([src/app/features/merchant/qr/mocks/mock-qr.api.ts](src/app/features/merchant/qr/mocks/mock-qr.api.ts)): La Ceiba ve «Taller de cerámica La Ceiba», ID `CER-0042` y el QR ilustrativo del mockup (el PNG y el PDF descargados son de prueba); cualquier otro comercio recibe el 404 de quien aún no registró su local.

`CategoriesApi` y `SitesApi` del admin se sustituyen por `MockCategoriesApi` y `MockSitesApi` ([src/app/features/admin/mocks/mock-admin.api.ts](src/app/features/admin/mocks/mock-admin.api.ts)); sus cambios duran mientras la pestaña esté abierta.

Los comercios que registres (M01) quedan en `localStorage` y pueden ingresar. Para limpiarlos, borra los datos del sitio en el navegador.

`ItineraryApi` (todo `/api/v1/itineraries`: historial, ruta en el mapa, reordenar, optimizar, quitar, reemplazar y «Cómo llegar») se sustituye por `MockItineraryApi` ([src/app/core/mocks/mock-itinerary.api.ts](src/app/core/mocks/mock-itinerary.api.ts), datos en `mock-itinerary.data.ts`). Hay dos rutas de prueba en Pereira: «Centro histórico» (5 paradas, a propósito sin optimizar) y una sin título, que se muestra como «Ruta del 28 de noviembre». El mock recalcula horarios, tramos y totales con la misma regla del back (4,5 km/h a pie). Los cambios quedan en `localStorage` (`turipat.mock.routes`); borra los datos del sitio para volver al inicio.

`CatalogApi` (intereses de «Armar mi ruta», `GET /api/v1/categories`) se sustituye por `MockCatalogApi`, con las mismas categorías de los lugares de prueba. Con mocks, «Armar mi ruta» genera las dos rutas con esos lugares y la elegida queda en el historial.

Sin mocks, las pantallas **no** caen a datos de ejemplo cuando el back falla: muestran el error y permiten reintentar.

### Ruta activa y «Cargar en el mapa»

`/route?id=<id>` abre esa ruta y la guarda como ruta activa del dispositivo (`ActiveItineraryService`, clave `turipat.activeItineraryId`); `/route` sin `id` abre la activa. «Cargar en el mapa» en «Mis rutas» navega a `/route?id=`. Quitar una parada sigue el contrato del back: las sugerencias y el reemplazo se piden con la parada todavía en la ruta, y solo si el turista rechaza el reemplazo se hace `DELETE …/stops/:placeId`.

### Panel de administración (`/admin`)

Protegido con `adminGuard`: sin sesión de administrador redirige a `/admin/login`, que usa el mismo `POST /auth/login` y solo deja pasar al rol `admin`. Las cuentas de admin no se registran desde la app: se crean en el back con `npm run admin:create`. Categorías: lista con `GET /admin/categories` (incluye `placesCount`), crear con `POST /categories` (el `code` se arma con el nombre) y editar o activar/desactivar con `PATCH /categories/:id`. Sitios: `/admin/heritage-sites` (lista paginada, crear en borrador, editar, publicar/despublicar, eliminar y fotos en `/:id/photos`). Sin mocks no hay datos de ejemplo: si el back falla, se muestra el error.

### Turista sin cuenta (`X-Anonymous-Id`)

El turista nunca necesita cuenta (RF-01). `AnonymousIdService` crea una vez un UUID por dispositivo y lo guarda en `localStorage` (`turipat.anonymousId`). `anonymousIdInterceptor` lo envía en la cabecera `X-Anonymous-Id` a `/itineraries` solo cuando no hay sesión; con sesión, el back identifica a la persona por el token.

## Estructura del proyecto

```
src/app/
├─ core/       # singletons: guards, interceptores, servicios globales, modelos transversales
│  ├─ config/      # API_URL y rutas de la API
│  ├─ models/      # api, auth, itinerary, catalog, place, geo
│  ├─ services/    # auth, itinerary, catalog, places, geolocation, storage
│  └─ mocks/       # mock-*.api (useMocks); `mock-places.data.ts` trae los lugares de ejemplo del Home
├─ shared/     # UI, directivas, pipes y utilidades reutilizables (sin lógica de negocio)
│  ├─ ui/          # componentes presentacionales (coming-soon, ...)
│  └─ utils/       # funciones puras (distance.ts, ...)
├─ layouts/    # cascarones de página
│  └─ tourist-layout/  # panel del turista con barra inferior; pestañas en tourist-nav.ts
└─ features/   # dominios funcionales con lazy loading
   ├─ auth/        # login/registro opcional del turista
   ├─ tourist/     # tourist.routes.ts
   │  ├─ explore/      # módulo Explorar: inicio visitante + permiso de ubicación (T01, T02)
   │  ├─ preferences/  # Armar mi ruta en /plan: horario e intereses, espera y rutas sugeridas (T03, T13, T04)
   │  └─ itinerary, history, map, check-in, coupons
   └─ merchant/    # auth, profile, qr, promotions, redemption, analytics (ruta /merchant)
```

Cada feature organiza sus piezas en `pages/` (componentes enrutados), `components/`, `services/` y `models/`; cada componente vive en su carpeta con `.ts`, `.html` (plantilla siempre aparte) y `.spec.ts`.

### Rutas del turista

| URL | Pantalla | Navegación principal |
| --- | --- | --- |
| `/` | Redirige a `/explore` | — |
| `/explore` | Inicio y permiso de ubicación (T01, T02) | Pestaña Explorar |
| `/plan` | Armar mi ruta: horario e intereses, espera y rutas sugeridas (T03, T13, T04) | Barra inferior |
| `/route` | Itinerario y mapa (T05 del equipo) | Pestaña Ruta |
| `/history` | Mis itinerarios (T12) | Pestaña Mis rutas |
| `/place/:id` | Detalle de sitio patrimonial (pendiente) | Barra inferior |
| `/sign-up` | Crear cuenta del turista (T11) | Pantalla completa |

El diseño es **mobile-first** y responsive: base para móvil, `md:` (≥ 768 px) para tablet y `lg:` (≥ 1024 px) para PC.

### Panel del comercio: agregar un módulo al menú

El panel vive dentro de `layouts/merchant-layout`: menú lateral colapsable en escritorio, riel en tableta y barra superior + pestañas en móvil. Menú y pestañas se arman solos con una lista. Ya hay tres módulos armados que sirven de guía:

| Módulo | Ruta | Página |
| --- | --- | --- |
| Resumen (M03, conectado al back) | `/merchant/dashboard` | `features/merchant/dashboard/pages/dashboard-page/` (piezas en `components/`: hero, tarjeta de cifra, gráfica de visitas y primeros pasos) |
| Mi negocio (ejemplo) | `/merchant/profile` | `features/merchant/profile/pages/profile-page/` |
| Código QR (M05, conectado al back) | `/merchant/qr` | `features/merchant/qr/pages/qr-page/` (piezas en `components/`: tarjeta del QR, «Cómo usarlo», vista previa del cartel y su ilustración) |

Para sumar otro (Promociones, Canjear cupón, Analíticas), copia ese patrón:

1. Crea la página en `features/merchant/<modulo>/pages/<modulo>-page/` (`.ts` + `.html`).
2. Regístrala como ruta hija del layout en `features/merchant/merchant.routes.ts` (junto a `dashboard`, `profile` y `qr`).
3. Agrega su entrada en `layouts/merchant-layout/merchant-nav.ts` (`label`, `shortLabel`, `route`, `icon`). Las entradas pendientes del mockup M03 ya están escritas en ese archivo y los íconos existen en `shared/ui/icon`.

**Convención de rutas:** una ruta plana por módulo, `/merchant/<modulo>`, con el nombre en inglés (`profile`, `qr`, `promotions`, `redeem`, `analytics`). Las pantallas internas de un módulo cuelgan de su ruta (`/merchant/promotions/new`, como hija de `promotions`), no de `dashboard`.

### Panel del turista (raíz): agregar un módulo a la barra inferior

La raíz `/` es el panel del turista: `layouts/tourist-layout` con la barra de navegación inferior (68 px) de los mockups T01, T05, T10 y T12. Sin login obligatorio. Las pestañas se arman solas con una lista; al pasar el cursor (o enfocar con teclado) cada una anima el ícono, un halo y el color. Estos son los módulos que ya tiene y sirven de guía:

| Pestaña | Ruta | Página |
| --- | --- | --- |
| Explorar | `/explore` (la raíz `/` redirige aquí) | `features/tourist/explore/pages/explore-page/` (T01 inicio y T02 permiso de ubicación; sus piezas en `explore/components/`; la lista «Cerca de ti» sale de `GET /places`, con `near` solo si el turista da su ubicación) |
| Armar mi ruta | `/plan` | `features/tourist/preferences/pages/plan-page/` (T03 → T13 → T04: horario e intereses, `POST /itineraries/suggest`, guardar con `POST /itineraries` y abrir el mapa) |
| Ruta | `/route` (`?id=`) | `features/tourist/itinerary/pages/itinerary-page/` (T05/T06, conectada al back) |
| Mis rutas | `/history` | `features/tourist/history/pages/my-itineraries-page/` (T12, conectada a `GET` y `DELETE /itineraries`) |
| Perfil | `/profile` | `features/tourist/profile/pages/profile-page/` (sin mockup: con sesión muestra nombre, correo y tipo de cuenta con Cerrar sesión; como visitante invita a crear cuenta o iniciar sesión) |

Las pantallas de cuenta (`/sign-up`, `/sign-in`) van fuera del panel, a pantalla completa. Para sumar otra pestaña (Cupones), copia ese patrón:

1. Crea la página en `features/tourist/<modulo>/pages/<modulo>-page/` (`.ts` + `.html`).
2. Regístrala como ruta hija del layout en `features/tourist/tourist.routes.ts`.
3. Agrega su entrada en `layouts/tourist-layout/tourist-nav.ts` (`label`, `route`, `icon`). La pendiente del mockup (Cupones) ya está escrita en ese archivo.

Las pantallas internas de un módulo o los flujos que no tienen pestaña propia también son rutas hijas del layout, así conservan la barra inferior. Ejemplo: desde Explorar, «Armar mi ruta» abre `/plan` (`features/tourist/preferences/pages/plan-page/`), que muestra el formulario, la espera y las rutas sugeridas en la misma página. La antigua pantalla de `/visitor` ya se migró a Explorar y esa ruta no existe.

Alias de imports disponibles: `@core/*`, `@shared/*`, `@features/*`, `@layouts/*`, `@env/*`.

## Trabajar con Claude Code

El proyecto está preparado para que Claude Code siga siempre las mismas reglas:

- [CLAUDE.md](CLAUDE.md) se carga automáticamente en cada sesión e **importa** la skill del proyecto, por lo que Claude la tiene en contexto en cada prompt.
- [.claude/skills/turipat-front/SKILL.md](.claude/skills/turipat-front/SKILL.md) contiene la estructura, las buenas prácticas de Angular 22 (signals, zoneless, Signal Forms, Tailwind) y las reglas de dominio derivadas de los requisitos (RF/RNF).
- [.mcp.json](.mcp.json) conecta el servidor MCP de Angular CLI para consultar la documentación oficial.

Si cambias la arquitectura o una convención, actualiza la skill y este README en el mismo cambio.

## Calidad y auditoría

Los requisitos no funcionales se verifican con:

- **Lighthouse** (rendimiento, PWA, accesibilidad) en móvil.
- **AXE / WCAG 2.1 AA** para accesibilidad.
- Pruebas en Chrome (Android) y Safari (iOS), últimas dos versiones.

## Recursos

- [Angular](https://angular.dev) · [Angular CLI](https://angular.dev/tools/cli) · [Tailwind CSS](https://tailwindcss.com/docs) · [Vitest](https://vitest.dev)
