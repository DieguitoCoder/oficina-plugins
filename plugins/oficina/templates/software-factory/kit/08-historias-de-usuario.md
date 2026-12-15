# 08 — Historias de usuario

> **Versión:** 0.1.0 · **Estado:** plantilla sin rellenar · **Responsable:** Clio · **Fase:** 0. Kickoff (y cada cambio de alcance)
> **Requerido por tamaño:** S: obligatorio · M: obligatorio · L: obligatorio
> **Para qué sirve:** Qué se construye, en trozos que caben en un PR pequeño y se pueden probar. Cada historia lleva criterios de aceptación en Gherkin.
> Los textos entre corchetes son instrucciones: bórralos al rellenar. Si el documento no aplica, pon al principio el bloque `> **No aplica — <motivo en una línea>.** Decidido el <fecha>; revisar si cambia el alcance.` en lugar de borrarlo.

## Historial de cambios

| Versión | Fecha | Autor | Cambio | PR |
|---|---|---|---|---|
| 0.1.0 | AAAA-MM-DD | [agente] | Plantilla inicial | |

## Convención

[ID `HU-NNN` correlativo. Historias INVEST: independientes, negociables, valiosas, estimables, pequeñas, probables. Una HU = una rama = un PR de menos de 400 líneas. `[Owner]` es el agente que la implementa.]

## Índice

[Una fila por HU; se actualiza al cerrar cada una.]

| ID | Título | Épica | Prioridad | Sprint | [Owner] | Reglas (`BIZ-*`/`SEC-*`) | Estado |
|---|---|---|---|---|---|---|---|
| |  |  |  |  |  |  |  |


## Plantilla de HU

```markdown
### HU-NNN — Título
**Como** [rol] **quiero** [capacidad] **para** [beneficio].
- Reglas: [`BIZ-...`, `SEC-...`] · Contrato: [endpoints] · Diseño: [`DS-...`/pantalla]
- Fuera de esta HU: [lo que no se toca]

**Criterios de aceptación**

    Escenario: [caso feliz]
      Dado [contexto]
      Cuando [acción]
      Entonces [resultado observable]

    Escenario: [caso de error o límite]
      Dado ...
      Cuando ...
      Entonces ...

- Definición de terminado: la de `11`, más [extras de esta HU]
```

## Historias

[Pega aquí cada HU con la plantilla. Mantén los criterios verificables: nada de 'rápido' o 'fácil' sin número.]
