# Flujos de usuario · TURIPAT

> Un buen flujo debe poder leerse de principio a fin.
> Cada diagrama se lee de arriba hacia abajo y usa los 6 elementos básicos.
> Alcance: navegación general y vistas del paquete 3 (T05, T06 y T12).
> Los flujos de administración (A01 y A02) se agregan con el paquete 6.

## Elementos básicos de un user flow

| Elemento            | Forma en el diagrama | Pregunta que responde                             |
| ------------------- | -------------------- | ------------------------------------------------- |
| Inicio              | cápsula              | ¿Desde dónde comienza la tarea?                    |
| Acción del usuario  | trapecio             | ¿Toca, escribe, busca, selecciona o confirma?      |
| Pantalla o sección  | rectángulo           | ¿En qué parte del producto ocurre?                 |
| Decisión            | rombo                | ¿Qué pasa si la respuesta es sí o no?              |
| Alternativa o error | círculo              | ¿Qué ocurre si falta un dato o algo sale mal?      |
| Resultado           | cápsula              | ¿Cómo sabe el usuario que terminó?                  |

## 1 · Mapa general del turista

```mermaid
flowchart TD
  I([Inicio · el turista abre TURIPAT en la calle]) --> P1[Pantalla · Inicio T01]
  P1 --> A1[/Acción · toca la pestaña Ruta\]
  A1 --> P2[Pantalla · Itinerario y mapa T05]
  P2 --> A2[/Acción · toca la pestaña Perfil\]
  A2 --> P3[Pantalla · Mis itinerarios T12]
  P3 --> A3[/Acción · toca Seguir en el mapa\]
  A3 --> P2
  P2 -.-> X1((Alternativa · Cupones está fuera de la demo))
  P3 --> R([Resultado · cambia de vista sin perder su ruta])
```

## 2 · T05 Itinerario y mapa (Mockup 08)

```mermaid
flowchart TD
  I([Inicio · tiene una ruta armada y está en la calle]) --> P1[Pantalla · /ruta · mapa y hoja del itinerario]
  P1 --> A1[/Acción · desliza la lista de paradas\]
  A1 --> D1{¿Quita alguna parada?}
  D1 -->|Sí| A2[/Acción · toca la ✕ de la parada\]
  A2 --> P2[Pantalla · hoja T06 · ver flujo 3]
  D1 -->|No| D2{¿Cambia el orden de las paradas?}
  D2 -->|Sí| A3[/Acción · arrastra el asa de la parada\]
  A3 --> X1((Alternativa · el arrastre real llega en la siguiente iteración))
  D2 -->|No| A4[/Acción · toca Optimizar ruta o Cómo llegar\]
  A4 --> X2((Alternativa · acciones pendientes de la siguiente iteración))
  P1 -.-> X3((Error · sin internet el mapa avisa «Mapa necesita internet»))
  P2 --> R([Resultado · ve el resumen y las paradas al día en el mapa])
  X1 --> R
  X2 --> R
  X3 --> R
```

## 3 · T06 Eliminar y reemplazar (Mockup 09)

```mermaid
flowchart TD
  I([Inicio · quitó una parada desde el itinerario T05]) --> P1[Pantalla · hoja ¿Quieres un lugar parecido?]
  P1 --> A1[/Acción · lee la confirmación con el nuevo tiempo y la distancia\]
  A1 --> D1{¿Agrega el lugar sugerido?}
  D1 -->|Sí| A2[/Acción · toca Sí, agregarlo\]
  A2 --> R1([Resultado · el lugar sugerido entra a la ruta])
  D1 -->|No| A3[/Acción · toca No, dejar la ruta así\]
  A3 --> R2([Resultado · vuelve al itinerario sin cambios])
  P1 -.-> X1((Alternativa · sin lugares parecidos abiertos la hoja solo confirma la eliminación))
  X1 --> R2
```

## 4 · T12 Mis itinerarios (Mockup 16)

```mermaid
flowchart TD
  I([Inicio · quiere retomar una ruta guardada]) --> P1[Pantalla · /itinerarios · Mis itinerarios]
  P1 --> A1[/Acción · revisa sus tarjetas de itinerario\]
  A1 --> D1{¿El itinerario está en curso?}
  D1 -->|Sí| A2[/Acción · toca Seguir en el mapa\]
  D1 -->|No| A3[/Acción · toca Cargar en el mapa\]
  A2 --> P2[Pantalla · T05 · sus paradas, su orden, su horario y sus intereses]
  A3 --> P2
  P2 --> R([Resultado · retoma la ruta donde la dejó])
  P1 --> D2{¿Elimina un itinerario?}
  D2 -->|Sí| A4[/Acción · toca el ícono de eliminar\]
  A4 --> X1((Alternativa · la confirmación del borrado llega en la siguiente iteración))
  X1 --> R2([Resultado · el itinerario sale de su lista])
  D2 -->|No| R
  P1 -.-> X2((Alternativa · sin itinerarios se muestra el estado vacío · pendiente))
  X2 -.-> R3([Resultado · ve una invitación a explorar y crear su primera ruta · pendiente])
  P1 -.-> X3((Error · si falla la sincronización se conserva lo guardado · pendiente))
  X3 -.-> R
```
