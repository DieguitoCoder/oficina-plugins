# 13 — Flujos y diagramas

> **Versión:** 0.1.0 · **Estado:** plantilla sin rellenar · **Responsable:** Clio (negocio) + Orion (técnicos) · **Fase:** 2. Arquitectura
> **Requerido por tamaño:** S: si aplica · M: si aplica · L: obligatorio
> **Para qué sirve:** Diagramas Mermaid de los flujos clave. Se versionan como texto y se revisan en el PR igual que el código.
> Los textos entre corchetes son instrucciones: bórralos al rellenar. Si el documento no aplica, pon al principio el bloque `> **No aplica — <motivo en una línea>.** Decidido el <fecha>; revisar si cambia el alcance.` en lugar de borrarlo.

## Historial de cambios

| Versión | Fecha | Autor | Cambio | PR |
|---|---|---|---|---|
| 0.1.0 | AAAA-MM-DD | [agente] | Plantilla inicial | |

## Convención

[Un bloque ```mermaid por flujo, con título y las reglas (`BIZ-*`) o HU que ilustra. Tipos: `flowchart` (procesos), `sequenceDiagram` (interacciones), `stateDiagram-v2` (estados), `erDiagram` (datos, ver `03`).]

## Flujos de negocio

[Los 3-5 recorridos principales del usuario.]

```mermaid
flowchart TD
  A[Inicio] --> B{Decisión}
  B -- sí --> C[Acción]
  B -- no --> D[Fin]
```

## Flujos técnicos

[Autenticación, ingesta, despliegue, integraciones.]

```mermaid
sequenceDiagram
  participant U as Usuario
  participant A as API
  U->>A: Petición
  A-->>U: Respuesta
```

## Estados

[Una máquina de estados por entidad con ciclo de vida.]
