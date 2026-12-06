---
name: turipat-front
description: Reglas de arquitectura, estructura de carpetas, convenciones y buenas prácticas de Angular 22 (signals, zoneless, standalone, Tailwind, PWA) para TURIPAT-FRONT. Úsala SIEMPRE antes de crear, modificar o revisar cualquier código, componente, servicio, ruta o estilo de este proyecto.
---

# TURIPAT-FRONT — Guía de desarrollo

Frontend de **TURIPAT: Ecosistema Inteligente para Turismo Patrimonial**, una PWA mobile-first (Chrome Android / Safari iOS) con dos perfiles: **Turista** (sin registro obligatorio) y **Comerciante/Artesano local**. El backend (repo `TURIPAT-BACK`) es Node.js + MongoDB con autenticación JWT.

Estas reglas son obligatorias. Si una petición del usuario las contradice, avisa antes de romperlas.

## 1. Stack

| Tema | Decisión |
| --- | --- |
| Framework | Angular 22 (standalone, **zoneless**, **OnPush por defecto**) |
| Lenguaje | TypeScript estricto (`strict`, sin `any`; usa `unknown`) |
| Estilos | **Tailwind CSS v4** (`@import 'tailwindcss'` en `src/styles.css`). Sin SCSS por componente salvo necesidad real |
| Estado | **Signals** (`signal`, `computed`, `linkedSignal`, `effect` solo para efectos secundarios) |
| Formularios | **Signal Forms** (`@angular/forms/signals`); si no aplica, Reactive Forms. Nunca template-driven |
| HTTP | `HttpClient` + interceptores funcionales; `httpResource` / `resource` para lecturas reactivas |
| Render | SPA + PWA (`@angular/service-worker`). **Sin SSR** |
| Tests | Vitest (`ng test`) |
| Gestor de paquetes | npm |

## 2. Estructura del proyecto

```
src/
├─ environments/            # environment.ts (prod) y environment.development.ts
└─ app/
   ├─ app.ts / app.config.ts / app.routes.ts
   ├─ core/                 # Singletons de la app. Se importa desde cualquier lado, no depende de features
   │  ├─ config/            # providers, tokens de inyección, constantes globales
   │  ├─ guards/            # authGuard, merchantGuard (funcionales: CanActivateFn)
   │  ├─ interceptors/      # authInterceptor (JWT), errorInterceptor (HttpInterceptorFn)
   │  ├─ services/          # AuthService, StorageService, GeolocationService, *.api.ts, *.store.ts compartidos
   │  ├─ models/            # interfaces/tipos transversales (Usuario, Comercio, Punto...)
   │  └─ mocks/             # datos y lógica de prueba que reemplazan al backend mientras no exista
   ├─ shared/               # Reutilizable y SIN lógica de negocio ni acceso a core/features
   │  ├─ ui/                # componentes presentacionales (botón, tarjeta, modal, rating...)
   │  ├─ directives/ pipes/ utils/ models/
   ├─ layouts/              # Cascarones de página
   │  ├─ tourist-layout/    # raíz /: panel del turista con barra inferior; pestañas en tourist-nav.ts
   │  ├─ merchant-auth-layout/ # ingreso del comercio (fondo + ilustración)
   │  └─ merchant-layout/   # panel del comerciante: sidebar colapsable + móvil; módulos en merchant-nav.ts
   └─ features/             # Una carpeta por dominio funcional, cargada con lazy loading
      ├─ auth/              # login / registro opcional del turista (RF-02, RF-03)
      ├─ tourist/           # tourist.routes.ts
      │  ├─ explore/        # módulo Explorar: inicio visitante y permiso de ubicación (T01, T02)
      │  ├─ preferences/    # rango horario, presupuesto, intereses (RF-05)
      │  ├─ itinerary/      # rutas sugeridas, drag & drop, optimizar, eliminar/reemplazar (RF-06..10)
      │  ├─ map/            # mapa interactivo y GPS externo (RF-11)
      │  ├─ check-in/       # cámara QR + validación 50 m (RF-12, RF-14)
      │  ├─ coupons/        # promociones y cupones (RF-13)
      │  └─ history/        # itinerarios guardados (RF-04)
      └─ merchant/          # merchant.routes.ts (prefijo de URL: /merchant)
         ├─ auth/           # registro con NIT + login (RF-15, RF-16)
         ├─ profile/        # perfil y descripción cultural (RF-17)
         ├─ qr/             # generar/descargar QR (RF-18)
         ├─ promotions/     # CRUD de promociones (RF-19)
         ├─ redemption/     # validar/redimir cupones (RF-20)
         └─ analytics/      # panel de afluencia (RF-21)
```

### Estructura interna de una feature

Cada feature se organiza en **carpetas por tipo de pieza**, y cada pieza vive en **su propio archivo**: el componente (`.ts`), su plantilla (`.html`), sus estilos (`.css`, solo si hacen falta), su test (`.spec.ts`), los servicios, los modelos y las rutas nunca se mezclan en un mismo archivo.

```
features/tourist/itinerary/
├─ itinerary.routes.ts                  # rutas de la feature (lazy)
├─ pages/                               # componentes enrutados (smart), uno por carpeta
│  └─ itinerary-page/
│     ├─ itinerary-page.ts              # clase del componente
│     ├─ itinerary-page.html            # plantilla (templateUrl, nunca inline)
│     ├─ itinerary-page.css             # solo si hace falta; lo normal es Tailwind en el HTML
│     └─ itinerary-page.spec.ts         # test del componente
├─ components/                          # componentes propios de la feature (dumb), misma forma que pages/
│  └─ stop-card/
│     ├─ stop-card.ts
│     ├─ stop-card.html
│     └─ stop-card.spec.ts
├─ services/                            # lógica y datos, un archivo por responsabilidad
│  ├─ itinerary.api.ts                  # HTTP puro
│  ├─ itinerary.store.ts                # estado con signals
│  └─ itinerary.store.spec.ts
├─ models/                              # tipos e interfaces de la feature
│  └─ itinerary.model.ts
└─ utils/                               # (opcional) funciones puras propias de la feature
```

Reglas de esta estructura:
- **Un componente = una carpeta** con su `.ts` + `.html` (+ `.css` si aplica) + `.spec.ts`. Esto aplica a `pages/`, `components/`, `shared/ui/` y `layouts/`.
- La plantilla **siempre** es un archivo `.html` aparte (`templateUrl`). Prohibido `template:` en línea, incluso en componentes pequeños.
- El componente solo orquesta la vista; la lógica de negocio y el acceso a datos van en `services/`, nunca dentro del componente.
- Crea las subcarpetas solo cuando haya algo que poner (no dejes carpetas vacías salvo los `.gitkeep` iniciales de la estructura base).
- Si una feature crece, puede tener sub-features con esta misma forma (ej. `features/tourist/itinerary/stop-editor/` con su propio `pages/`, `components/`, `services/`).

Reglas de dependencia (de afuera hacia adentro, nunca al revés):
- `features/*` puede importar de `core`, `shared` y `layouts`.
- `shared` NO importa de `core` ni de `features`.
- `core` NO importa de `features`.
- Una feature **no importa de otra feature**. Si dos features necesitan lo mismo, súbelo a `core` o `shared`.
- Alias de imports: `@core/*`, `@shared/*`, `@features/*`, `@layouts/*`, `@env/*`. Dentro de una misma feature usa rutas relativas.

## 3. Convenciones de código

**Nombres de archivo (style guide 2025, sin sufijo de tipo):** `home.ts`, `home.html`, `auth.ts`... Para distinguir roles usa un sufijo de rol con punto cuando aporte claridad: `itinerary.store.ts`, `itinerary.api.ts`, `auth.guard.ts`, `auth.interceptor.ts`, `itinerary.routes.ts`, `itinerary.model.ts`. Un archivo = una responsabilidad. Nombres en `kebab-case`, clases en `PascalCase`.

**Idioma:** código (variables, clases, métodos) en **inglés**; textos de interfaz, mensajes de error al usuario y documentación en **español**. El prefijo de selectores es `app-`.

**Componentes**
- Standalone siempre; **no** escribas `standalone: true` ni `changeDetection: OnPush` (ya son el valor por defecto).
- `input()`, `output()`, `model()`; nada de `@Input/@Output`. Estado derivado con `computed()`.
- Inyección con `inject()`, nunca por constructor.
- `host: {}` en el decorador; prohibido `@HostBinding` / `@HostListener`.
- Plantillas con control flow nativo: `@if`, `@for` (siempre con `track`), `@switch`, `@defer` para cargas diferidas. Prohibido `*ngIf/*ngFor`, `ngClass`, `ngStyle`, `CommonModule`.
- Usa bindings `[class.x]` / `[style.x]`. Plantillas pequeñas y sin lógica; si crece, muévela a `computed()`.
- Componentes pequeños, una responsabilidad. Plantilla siempre en `.html` aparte con `templateUrl` (ruta relativa al `.ts`); estilos en `.css` aparte con `styleUrl` solo si hacen falta.
- Imágenes estáticas con `NgOptimizedImage`.

**Estado**
- Estado local en el componente con `signal()`. Estado compartido en un servicio/store de la feature, exponiendo `asReadonly()` y mutando solo mediante métodos del servicio.
- Nunca `mutate`; usa `set` / `update` con valores inmutables.
- `effect()` solo para sincronizar con el exterior (localStorage, analytics, DOM). No para derivar estado (usa `computed`/`linkedSignal`).

**Servicios**
- Una responsabilidad. Singletons con el decorador `@Service` (Angular 22) o `@Injectable({ providedIn: 'root' })`.
- Capa de datos separada de la de estado: `*.api.ts` (HTTP puro) y `*.store.ts` (signals).
- Nunca llames a `HttpClient` desde un componente.
- **Front ↔ back:** `environment.useMocks` en `false` usa el back real (`TURIPAT-BACK`, `/api/v1`); en `true`, el mock. Un cambio de contrato se acuerda primero con quien tiene el back y el mock se mantiene igual al back. **Front primero, back después:** todo acceso a datos tiene una versión simulada en `core/mocks/` (o `features/*/mocks/`) con la misma forma y los mismos errores (`ApiError`) que el back, y se activa con `environment.useMocks`. Al agregar una `*.api.ts` nueva, agrega su mock con datos de prueba y documéntalos en el README. Integrar con el back es cambiar la bandera, no tocar pantallas.
- Si un estado lo usan varias features (p. ej. la ruta del turista), su store va en `core/services/`.

**Rutas**
- Todas las features con **lazy loading** (`loadChildren` / `loadComponent`). Guards e interceptores **funcionales**. Cada ruta con `title`.
- Rutas del comerciante bajo `/merchant`; las URL van en inglés y los textos de pantalla en español. Ingreso y registro: `/merchant/login`, `/merchant/register`. Panel (protegido con `merchantGuard`, dentro de `merchant-layout`): una ruta plana por módulo, `/merchant/<modulo>` (`dashboard`, `profile`, `qr`, `promotions`, `redeem`, `analytics`); las pantallas internas cuelgan de la ruta del módulo (`/merchant/promotions/new`). Para sumar un módulo: página en `features/merchant/<modulo>/pages/`, ruta hija en `merchant.routes.ts` y entrada en `layouts/merchant-layout/merchant-nav.ts` (ejemplos: `dashboard` y `profile`). El turista **nunca** queda bloqueado por login (RF-02). La raíz `/` es el panel del turista (`tourist-layout`, barra inferior): una ruta plana por módulo (`/explore`, `/route`, ...) como hija del layout y una pestaña en `layouts/tourist-layout/tourist-nav.ts` (ejemplos: `explore` y `route`). `/explore` es el módulo Explorar (T01 y T02, `features/tourist/explore`); `/plan` arma la ruta (T03, T13 y T04, `features/tourist/preferences`) y también es hija del layout para conservar la barra inferior.

**RxJS:** solo para flujos de eventos o cuando una API lo exige. Convierte con `toSignal()` / `toObservable()`. Evita suscripciones manuales; si son inevitables usa `takeUntilDestroyed()`.

**TypeScript:** `interface` para modelos, `type` para uniones; sin `any`; `readonly` donde aplique; tipa los retornos públicos.

## 4. Reglas de dominio que afectan al frontend

- **Modo visitante (RF-01):** el itinerario activo y las preferencias se guardan en `localStorage` mediante `StorageService` (envuelve en try/catch; el acceso puede fallar). Al iniciar sesión se sincroniza con el backend sin duplicar (RF-03).
- **Límites (RF-05/06):** máximo **12 h** por día y **10 paradas** por itinerario. Valida en formulario y en el store.
- **Drag & Drop (RF-07):** usa CDK `@angular/cdk/drag-drop` (táctil). Reordenar **no** reoptimiza; solo el botón "Optimizar ruta" lo hace (RF-08), de forma asíncrona con indicador de carga (RNF-02).
- **Eliminar parada (RF-09/10):** recalcula distancia/tiempo; pregunta antes de sugerir reemplazo.
- **Check-in (RF-12):** requiere cámara + GPS; solo válido a ≤ 50 m del local. Maneja permisos denegados con mensajes claros.
- **Mapa (RF-11):** requiere conexión; el enlace a GPS externo envía lat/lng exactas.
- **Privacidad (RF-21, Ley 1581):** el panel del comerciante muestra métricas anónimas; jamás datos personales del turista. Pide permisos de geolocalización solo cuando se necesitan.
- **Sesión (RNF-07):** JWT con cierre automático por inactividad y logout seguro. El token no se loguea ni se expone en la URL.

## 5. Calidad no funcional (se audita)

- **Accesibilidad:** debe pasar AXE y WCAG 2.1 AA: contraste alto, foco visible, ARIA correcto, `label` en todos los campos, objetivos táctiles ≥ 44×44 px (RNF-05).
- **Rendimiento:** Lighthouse mobile; lazy loading, `@defer`, `NgOptimizedImage`, sin trabajo pesado en el hilo principal (RNF-03/04).
- **Seguridad:** nunca `innerHTML` con datos no confiables ni `bypassSecurityTrust*`; XSS/CSRF cubiertos por el sanitizador de Angular y el token en cabecera `Authorization`.
- **Compatibilidad:** últimas 2 versiones de Chrome Android y Safari iOS (RNF-06). Diseño **mobile-first**: empieza por pantalla pequeña y escala con `sm:`/`md:`.
- **PWA:** manifiesto y `ngsw-config.json` en regla; el service worker solo se activa en producción.

## 6. Flujo de trabajo

1. Antes de escribir código, lee esta guía y ubica dónde vive lo nuevo (feature, core o shared).
2. Genera con el CLI cuando exista schematic: `ng generate component features/tourist/itinerary/pages/itinerary-page --style=none` (crea `.ts`, `.html` y `.spec.ts` en su carpeta; añade el `.css` solo si lo necesitas) o `ng generate service features/tourist/itinerary/services/itinerary.store`. Pregunta al CLI MCP (`angular-cli`) por la documentación de Angular si dudas de una API.
3. Escribe o actualiza el test junto al código (`*.spec.ts`, Vitest).
4. Verifica antes de dar algo por terminado: `npm run build` y `npm test` sin errores.
5. Si cambias la estructura o una convención, actualiza este archivo y el `README.md`.
