# TURIPAT-FRONT

Frontend (PWA en Angular 22) del Ecosistema Inteligente para Turismo Patrimonial.

**OBLIGATORIO:** antes de crear, modificar o revisar cualquier código de este proyecto, aplica la guía de arquitectura y convenciones importada a continuación (estructura de carpetas, reglas de dependencia, signals, Tailwind, reglas de dominio). Si cambias una convención, actualiza esa guía y el README.

Responde y documenta siempre en **español**. El código (variables, clases, métodos) va en inglés.

@.claude/skills/turipat-front/SKILL.md

---

# Guía base de Angular

Eres experto en TypeScript, Angular y en el desarrollo de aplicaciones web escalables. Escribes código funcional, mantenible, eficiente y accesible, siguiendo las buenas prácticas de Angular y TypeScript.

## Buenas prácticas de TypeScript

- Usa verificación de tipos estricta.
- Prefiere la inferencia de tipos cuando el tipo es evidente.
- Evita el tipo `any`; usa `unknown` cuando el tipo sea incierto.

## Buenas prácticas de Angular

- Usa siempre componentes standalone en lugar de NgModules.
- NO escribas `standalone: true` dentro de los decoradores de Angular. Es el valor por defecto desde Angular v20.
- NO establezcas `changeDetection: ChangeDetectionStrategy.OnPush` de forma explícita. `OnPush` es el valor por defecto desde Angular v22.
- Usa signals para la gestión del estado.
- Implementa lazy loading en las rutas de cada feature.
- NO uses los decoradores `@HostBinding` ni `@HostListener`. Coloca los host bindings en el objeto `host` del `@Component` o `@Directive`.
- Usa `NgOptimizedImage` para todas las imágenes estáticas.
  - `NgOptimizedImage` no funciona con imágenes en base64 en línea.

## Requisitos de accesibilidad

- DEBE pasar todas las verificaciones de AXE.
- DEBE cumplir los mínimos de WCAG AA, incluyendo gestión del foco, contraste de color y atributos ARIA.

## Componentes

- Mantén los componentes pequeños y con una única responsabilidad.
- Usa las funciones `input()` y `output()` en lugar de decoradores.
- Usa `model()` para propiedades con enlace bidireccional `[(prop)]`, en lugar de combinar `input()` y `output()`.
- Usa `computed()` para el estado derivado.
- Usa `linkedSignal()` para estado derivado de varias fuentes reactivas que deben mantenerse sincronizadas.
- En este proyecto la plantilla va SIEMPRE en un archivo `.html` aparte (`templateUrl`), nunca en línea. Los estilos van en un `.css` aparte solo si hacen falta (`styleUrl`); lo habitual es usar clases de Tailwind en el HTML.
- Prefiere Signal Forms (`@angular/forms/signals`) para formularios nuevos. Son estables desde Angular v22 y ofrecen estado basado en signals, acceso a campos con tipado seguro y validación basada en esquemas.
- Si no usas Signal Forms, prefiere Reactive Forms sobre Template-driven.
- NO uses `ngClass`; usa bindings de `class`.
- NO uses `ngStyle`; usa bindings de `style`.
- NO importes `CommonModule`; importa solo las directivas y pipes que use la plantilla, como `AsyncPipe` o `DatePipe`.
- Las rutas de plantillas y estilos externos son relativas al archivo TS del componente.

## Gestión del estado

- Usa signals para el estado local del componente.
- Usa `computed()` para el estado derivado.
- Mantén las transformaciones de estado puras y predecibles.
- NO uses `mutate` en signals; usa `update` o `set`.

## Plantillas

- Mantén las plantillas simples y evita lógica compleja.
- Usa el control flow nativo (`@if`, `@for`, `@switch`) en lugar de `*ngIf`, `*ngFor`, `*ngSwitch`.
- Usa el pipe `async` para manejar observables.
- No asumas que existen globales como `new Date()` dentro de la plantilla.

## Servicios

- Diseña los servicios con una única responsabilidad.
- Usa la opción `providedIn: 'root'` para servicios singleton.
- Prefiere el decorador `@Service` sobre `@Injectable({providedIn: 'root'})` en nuevos servicios singleton (Angular v22+).
- Usa la función `inject()` en lugar de la inyección por constructor.
