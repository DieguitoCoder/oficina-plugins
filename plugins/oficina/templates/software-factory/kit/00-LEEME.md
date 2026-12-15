# 00 — Leeme: índice y cómo leer el kit

> **Versión:** 0.1.0 · **Estado:** plantilla sin rellenar · **Responsable:** Atlas (con Clio en el kickoff) · **Fase:** 0. Kickoff (se mantiene todo el proyecto)
> **Requerido por tamaño:** S: obligatorio · M: obligatorio · L: obligatorio
> **Para qué sirve:** Puerta de entrada al kit. Dice qué documento leer según la tarea, cuáles aplican a este proyecto y quién es dueño de cada uno.
> Los textos entre corchetes son instrucciones: bórralos al rellenar. Si el documento no aplica, pon al principio el bloque `> **No aplica — <motivo en una línea>.** Decidido el <fecha>; revisar si cambia el alcance.` en lugar de borrarlo.

## Historial de cambios

| Versión | Fecha | Autor | Cambio | PR |
|---|---|---|---|---|
| 0.1.0 | AAAA-MM-DD | [agente] | Plantilla inicial | |

## Cómo leer el kit

[Una línea: el kit es la única fuente de verdad. Si el código y el kit se contradicen, se arregla uno de los dos en el mismo PR. Si algo no está decidido, se detiene y se pregunta en `14`.]

## Qué leer según la tarea

[Tabla tarea -> documentos. Copia la de `CLAUDE.md` y ajústala.]

| Tarea | Lee primero | Después |
|---|---|---|
| |  |  |


## Documentos y aplicabilidad

[Marca con una X el tamaño del proyecto y pon el bloque `No aplica — <motivo>` (ver arriba) en los que se omitan. Nunca se omiten en silencio.]

| Doc | Responsable | Fase | S | M | L | Aplica a este proyecto |
|---|---|---|---|---|---|---|
| `00-LEEME` | Atlas (con Clio en el kickoff) | 0 | ● | ● | ● | [ ] |
| `01-vision-y-alcance` | Clio | 0 | ● | ● | ● | [ ] |
| `02-arquitectura-tecnica` | Orion | 2 | — | ● | ● | [ ] |
| `03-modelo-de-datos` | Quartz | 3 | — | ● | ● | [ ] |
| `04-contrato-api` | Orion + Forge (aprueban ambos lados) | 5 | — | ○ | ● | [ ] |
| `05-logica-de-negocio` | Clio (reglas) + Orion (diseño) | 1-2 | — | ○ | ● | [ ] |
| `06-ingesta-de-datos` | Quartz + Forge | 3 | — | ○ | ○ | [ ] |
| `07-seguridad` | Aegis | 4 | — | ● | ● | [ ] |
| `08-historias-de-usuario` | Clio | 0 | ● | ● | ● | [ ] |
| `09-plan-de-sprints` | Atlas | 1 | ○ | ○ | ● | [ ] |
| `10-flujo-git-y-colaboracion` | Rex | 6 | ○ | ● | ● | [ ] |
| `11-estandares-de-codigo` | Ford (CI) + Lens (criterios) | 7 | ● | ● | ● | [ ] |
| `12-glosario` | Clio | 0 | ○ | ○ | ● | [ ] |
| `13-flujos` | Clio (negocio) + Orion (técnicos) | 2 | ○ | ○ | ● | [ ] |
| `14-registro-de-pendientes` | Atlas (todos los agentes escriben) | Todo el proyecto | ● | ● | ● | [ ] |
| `15-diseno-y-ux` | Iris | 2b | ○ | ● | ● | [ ] |

## Convención de IDs

[Un prefijo por tipo; el número no se reutiliza ni se renumera.]

| Prefijo | Qué es | Vive en |
|---|---|---|
| `HU-NNN` | Historia de usuario | `08` |
| `BIZ-<DOM>-NN` | Regla de negocio (el dominio lo elige el proyecto) | `05` |
| `ING-NN` | Regla de ingesta de datos | `06` |
| `SEC-NN` | Requisito o control de seguridad | `07` |
| `DS-NN` | Regla del sistema de diseño | `15` |
| `ADR-NNN` | Decisión de arquitectura | `02` |
| `PEND-NNN` | Pendiente o pregunta abierta | `14` |
| `R-NN` | Riesgo | `09` |

## Control de versiones del kit

[Cada PR que toca el kit sube la versión del documento y añade una fila a su historial. El número lo asigna el PR al entrar a la rama de integración, no la rama al nacer: quien mergea segundo renumera.]
