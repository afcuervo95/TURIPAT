# Flujo de usuario · Modo visitante

> Vistas: **T01** Inicio modo visitante, **T02** Permiso de ubicación y **T05** Selección de
> preferencias y horario (con sus pantallas Armando tus rutas y Rutas para ti).
> Mismo formato que [user-flow.md](user-flow.md): se lee de arriba hacia abajo y usa los
> 6 elementos básicos.

## Elementos básicos de un user flow

| Elemento            | Forma en el diagrama | Pregunta que responde                         |
| ------------------- | -------------------- | --------------------------------------------- |
| Inicio              | cápsula              | ¿Desde dónde comienza la tarea?               |
| Acción del usuario  | trapecio             | ¿Toca, escribe, busca, selecciona o confirma? |
| Pantalla o sección  | rectángulo           | ¿En qué parte del producto ocurre?            |
| Decisión            | rombo                | ¿Qué pasa si la respuesta es sí o no?         |
| Alternativa o error | círculo              | ¿Qué ocurre si falta un dato o algo sale mal? |
| Resultado           | cápsula              | ¿Cómo sabe el usuario que terminó?            |

## T01 · T02 · T05 — Del inicio a la ruta elegida

```mermaid
flowchart TD
  I(["Inicio · el turista abre TURIPAT sin registrarse"]) --> P1["Pantalla · Inicio T01"]
  P1 --> D1{"¿Ya decidió antes sobre la ubicación?"}
  D1 -->|No| P2["Pantalla · aviso ¿Usamos tu ubicación? T02"]
  D1 -->|Sí| P3["Pantalla · Inicio con lugares para visitar"]

  P2 --> D2{"¿Permite la ubicación?"}
  D2 -->|Sí| A1[/"Acción · toca Permitir ubicación"\]
  A1 --> D3{"¿Se obtiene la ubicación?"}
  D3 -->|Sí| P3
  D3 -->|No| X1(("Error · aviso con Reintentar o cómo activarla"))
  X1 -.-> P3
  D2 -->|No| A2[/"Acción · toca Ahora no"\]
  A2 --> X2(("Alternativa · sigue sin ubicación; lugares sin distancia"))
  X2 -.-> P3

  P3 --> A3[/"Acción · toca Armar mi ruta"\]
  A3 --> P4["Pantalla · Tu recorrido T05"]
  P4 --> A4[/"Acción · elige horario e intereses"\]
  A4 --> D4{"¿Horario válido de máximo 12 h y al menos un interés?"}
  D4 -->|No| X3(("Error · mensaje bajo el campo; Generar rutas desactivado"))
  X3 -.->|corrige| A4
  D4 -->|Sí| A5[/"Acción · toca Generar rutas"\]

  A5 --> P5["Pantalla · Armando tus rutas"]
  P5 --> D5{"¿Cancela mientras espera?"}
  D5 -->|Sí| P4
  D5 -->|No| D6{"¿Encontró rutas?"}
  D6 -->|No| X4(("Alternativa · sin rutas o error: Cambiar recorrido o Reintentar"))
  X4 -.-> P4
  D6 -->|Sí| P6["Pantalla · Rutas para ti · opciones A y B"]

  P6 --> A6[/"Acción · elige la opción A o B"\]
  A6 --> R(["Resultado · su ruta queda guardada en el dispositivo"])
```

### Reglas que muestra el diagrama

| Regla                                                                          | Requisito    |
| ------------------------------------------------------------------------------ | ------------ |
| Se usa sin cuenta; preferencias y ruta quedan en el dispositivo                | RF-01, RF-02 |
| La ubicación se pide con explicación y se puede seguir sin ella                | Ley 1581     |
| Máximo 12 h por día y al menos un interés                                      | RF-05        |
| Rutas con máximo 10 paradas y solo lugares abiertos en el horario              | RF-06        |
| Mientras se arman las rutas se ve el progreso y se puede cancelar              | RNF-02       |
