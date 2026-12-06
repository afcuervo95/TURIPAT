# Observaciones al código existente vs. la skill `turipat-front`

> Documento para el equipo · TP-68 · 12 de noviembre de 2026
> Alcance: `src/app/features/explore/` tal como está en `main` (commit `10a69d5`) y lo que se ve en el navegador en `http://localhost:4200`.
> Referencia: [`.claude/skills/turipat-front/SKILL.md`](../.claude/skills/turipat-front/SKILL.md), las reglas de desarrollo (PDF 06) y la guía de diseño (mockups 01 y 02).
> Objetivo: acordar un estándar común. No es una crítica a nadie: el código funciona y el diseño se reproduce bien; lo que sigue son diferencias con la skill que conviene corregir antes de que el patrón se copie al resto de pantallas.

## 1. Resumen

| #   | Hallazgo                                                                                                                | Dónde             | Regla de la skill               | Prioridad |
| --- | ----------------------------------------------------------------------------------------------------------------------- | ----------------- | ------------------------------- | --------- |
| 1   | Sin puntos de quiebre: contenedor fijo de 390 px copiado en cada pantalla                                               | ambos componentes | §5 Compatibilidad, mobile-first | Alta      |
| 2   | Estado en campos mutables, sin signals; se usa `ChangeDetectorRef.markForCheck()`                                       | ambos             | §3 Estado                       | Alta      |
| 3   | Navegación por booleanos en vez de rutas (`mostrarFormularioRuta`, `generando`, `mostrandoOpciones`)                    | ambos             | §3 Rutas                        | Alta      |
| 4   | Plantilla en línea dentro del `.ts` (335 y 516 líneas en un solo archivo)                                               | ambos             | §2 plantilla en `.html` aparte  | Alta      |
| 5   | Colores en hex sueltos (103 apariciones) en lugar de tokens del sistema de diseño                                       | ambos             | §1 Estilos, TP-105              | Alta      |
| 6   | Lógica de negocio dentro del componente (geolocalización, distancia, generación de rutas) y datos de prueba incrustados | ambos             | §3 Servicios                    | Alta      |
| 7   | `standalone: true`, `CommonModule`, `ngClass`, `@Output()` + `EventEmitter`, getters en vez de `computed()`             | ambos             | §3 Componentes                  | Media     |
| 8   | Sin tests (`*.spec.ts`)                                                                                                 | ambos             | §6 Flujo de trabajo             | Media     |
| 9   | Nombres de archivo con sufijo `.component` y miembros en español                                                        | ambos             | §3 Nombres e idioma             | Baja      |
| 10  | Íconos SVG repetidos en línea; botones sin acción                                                                       | ambos             | §3 / `shared/ui`                | Baja      |

## 2. Lo que se ve en pantalla (captura de `localhost:4200`)

![Inicio visitante en escritorio](./img/inicio-visitante-escritorio.png)

Observaciones:

- **Es una columna de teléfono flotando en el centro** de una pantalla de escritorio, con el fondo gris `#e9e7e1` a los lados. No hay ningún `sm:`, `md:` ni `lg:` en todo `explore/`.
- El ancho `max-w-[390px]` y el fondo se repiten dentro de cada componente (`inicio-visitante` y `crear-ruta`). Debería vivir una sola vez en un layout (`layouts/tourist-layout`).
- La barra inferior (`Explorar · Ruta · Cupones · Perfil`) está posicionada con `absolute` dentro del componente de la pantalla. Debe ser parte del layout, común a todas las pantallas del turista.
- Los botones «Escanear el QR de un lugar», «Ruta», «Cupones» y «Perfil» no hacen nada: no hay rutas ni acciones asociadas.
- El gris de fondo, el verde azulado del héroe (`#218985`) y el fondo `#f7f9f8` **no son los del sistema de diseño**: la guía define turquesa `#0F6E6E` (`--color-sea`), lienzo `#F4F2EE` (`--color-canvas`) y el fondo de tejido «rombos al 7 % sobre #F4F2EE» (`.fabric`).
- Los títulos usan `font-black` (peso 900), pero en `index.html` solo se cargan Bricolage Grotesque 600/700. El navegador sintetiza el peso; no es el de la guía.

### Qué dice el diseño sobre responsive (para no pedir de más)

La guía de diseño (mockup 02) define:

| Superficie                          | Formato                                                                                                                                           |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| PWA del turista                     | **Móvil 390 px** (único formato diseñado)                                                                                                         |
| Panel del comercio y administración | **Móvil** < 768 · **Tableta** 768–1199 (riel lateral de 96 px) · **Escritorio** ≥ 1200 (menú lateral de 240 px, 12 columnas, margen 40, canal 24) |

Entonces:

- **Comercio y administración (TP-68 M01/M02, TP-69, TP-70):** deben ser responsive con los tres puntos de quiebre. Es lo que se construye en los PR de M02 y M01.
- **Turista:** el diseño solo cubre 390 px, así que la columna centrada es una decisión válida **si es deliberada**. Lo que sobra es que esté repetida y sin un comportamiento definido para pantallas anchas. Propuesta: un único `tourist-layout` con la columna de hasta 390 px centrada sobre el fondo `.fabric`, y que en pantallas pequeñas ocupe todo el ancho. **Pendiente de acordar con diseño** si en tableta/escritorio debe verse distinto (ver §6).

## 3. Detalle de código

### 3.1 Estado y detección de cambios (hallazgos 2 y 3)

Archivos: `inicio-visitante.component.ts`, `crear-ruta.component.ts`.

- Campos mutables como `ubicacionAutorizada`, `solicitandoUbicacion`, `errorUbicacion`, `horaInicio`, `categorias`, `opcionSeleccionada`. Ninguno es un `signal()`; no hay ningún `computed()`.
- El proyecto es **zoneless**: los cambios en campos normales no actualizan la vista por sí solos. Por eso el código recurre a `ChangeDetectorRef.markForCheck()` dentro de `finally` y de un `setTimeout`. Con signals no haría falta.
- Los «pasos» de la pantalla se controlan con booleanos (`mostrarFormularioRuta`, `generando`, `mostrandoOpciones`, `opcionConfirmada`). El botón «atrás» del navegador no funciona, no se puede enlazar una pantalla ni recargarla en el mismo punto. Cada paso debe ser una ruta (`/ruta/nueva`, `/ruta/opciones`) o, mínimo, un `signal` de un solo estado (`'editando' | 'generando' | 'opciones'`).
- `get duracionHoras()`, `get puedeGenerar()`, `get interesesResumen()`… se recalculan en cada ciclo; son candidatos directos a `computed()`.
- `alternarCategoria()` reasigna el arreglo completo; con signals sería `categorias.update(...)`.

### 3.2 Plantillas y estilos (hallazgos 4 y 5)

- Todo el HTML está en `template: \`...\``dentro del`.ts`(335 y 516 líneas). La skill pide`.ts`+`.html` separados y componentes pequeños. Cada archivo mezcla cabecera, héroe, formulario, tarjetas de ruta, hoja de permiso y barra inferior.
- 103 colores hex sueltos (`bg-[#c83212]`, `text-[#087e80]`, `border-[#e7ded5]`…) y `style="background-image: repeating-linear-gradient(...)"` copiado a mano. Los tokens ya existen en `src/styles.css` (TP-105): `bg-brand`, `text-sea`, `bg-canvas`, `border-line`, `.gradient-action`, `.fabric`, `.ala-strip`, `rounded-[var(--radius-btn)]`. Usar los tokens evita que cada pantalla derive en un tono distinto y permite cambiar la paleta en un solo lugar.
- Medidas arbitrarias (`h-[241px]`, `text-[28px]`, `pb-[92px]`) que replican el mockup al píxel. Para móvil está bien como punto de partida, pero deben apoyarse en la escala del sistema (4·8·12·16·20·24·32·48) y en el margen lateral de 20 px.

### 3.3 Arquitectura (hallazgo 6)

- `inicio-visitante` contiene el pedido de geolocalización (`navigator.geolocation`), el cálculo de distancia (fórmula de Haversine), el formateo y la lista de lugares de prueba. `crear-ruta` contiene la generación simulada de rutas (`setTimeout` de 1,2 s) y las dos rutas de ejemplo. Nada de esto es de un componente: va en `core/services` (geolocalización) y en `features/tourist/itinerary/services` (rutas), con una interfaz `*.api.ts` y un `*.store.ts`.
- Los datos de prueba deben quedar en un servicio simulado (como se hará con T11), no en la clase del componente, para cambiarlos por el back sin tocar la vista.
- Ubicación: `features/explore/` no existe en la estructura de la skill. Corresponde a `features/tourist/` (`preferences`, `itinerary`, `map`, …).

### 3.4 Convenciones de componente (hallazgos 7, 9 y 10)

- `standalone: true` está de más (valor por defecto); `CommonModule` y `ngClass` están prohibidos (usar `[class.x]` o `[class]`).
- `@Output() volver = new EventEmitter()` → `volver = output<void>()`. `FormsModule` con `[(ngModel)]` → Signal Forms (`@angular/forms/signals`).
- Sufijo `.component` y nombres en español (`mostrarFormularioRuta`, `lugaresCercanos`, `generarRutas`). La skill pide nombres de archivo sin sufijo y código en inglés; los textos que ve el usuario sí van en español.
- Los mismos SVG (pin, flecha, QR, brújula) están copiados varias veces en línea. Extraer un componente `shared/ui/icon` (trazo de 1,75 px, 24 px, según la guía).
- Faltan `title` en las rutas y `aria-live` para los mensajes de error de ubicación; la mayoría de los botones sí tienen `type="button"` y `aria-label`, eso está bien.

### 3.5 Pruebas (hallazgo 8)

No hay `*.spec.ts` en `explore/`. Lo mínimo: probar la lógica extraída (distancia, formateo, validación de horario ≤ 12 h y de 10 paradas máximo) y que cada pantalla renderiza sin errores.

## 4. Lo que está bien

- El resultado visual replica fielmente el mockup móvil (héroe, jerarquía, botones con el degradado de acción).
- Hay atención a accesibilidad: `aria-label` en botones de ícono, `aria-current`, `legend`, `type="button"`.
- Se usa control flow nativo (`@if`, `@for` con `track`), no `*ngIf`/`*ngFor`.
- Manejo de errores de geolocalización con mensajes claros en español, y limpieza del temporizador en `ngOnDestroy`.
- Validación de la regla de negocio de 12 h máximo (RF-05) ya contemplada.

## 5. Cómo se va a corregir

Se refactoriza `features/explore/` al estándar de la skill en PR separados (≤ 400 líneas cada uno) desde la rama `TP-68`, y se documenta en `docs/refactor-explore.md`. Orden propuesto:

1. `tourist-layout` (columna, fondo `.fabric`, barra inferior con rutas) y componentes de `shared/ui` necesarios.
2. `inicio-visitante` → `features/tourist/...` con servicio de geolocalización, signals y tokens.
3. `crear-ruta` dividido en componentes (formulario de horario/intereses, tarjetas de ruta, estado de carga) y servicio de rutas simulado.

**Aviso (regla 3):** ese código pertenece al paquete 1/2. Antes de abrir esos PR se coordina con quien lo está trabajando para no pisar cambios en curso.

## 6. Decisiones abiertas para el equipo

1. **Turista en pantallas anchas:** ¿columna centrada de 390 px (propuesta) o un diseño propio para tableta/escritorio? Solo diseño puede definirlo.
2. **Contrato de M01:** el mockup trae _Dirección_ y no trae _Teléfono_; el back exige `phone` y rechaza `address` (schema estricto). Hay que decidir si el back hace `phone` opcional y acepta `address`, o si el mockup agrega el teléfono.
3. **PDF 05 «Paquetes y responsables»:** los mockups 15, 17/18/33 y 19/20/34 aparecen en el paquete 2 y el paquete 4 sale sin mockups. Por contenido (T11, M01, M02) son del paquete 4; conviene corregir el PDF.
4. **Endpoint de turista:** el back solo tiene registro y login de comercio. T11 (crear cuenta del turista) y «Continuar con Google» no tienen endpoint; se simulan en el front hasta que exista.
5. **Dueño de `explore/`:** confirmar quién lo mantiene para coordinar el refactor.
