# 02 — Arquitectura técnica

> **Versión:** 0.1.0 · **Estado:** plantilla sin rellenar · **Responsable:** Orion · **Fase:** 2. Arquitectura
> **Requerido por tamaño:** S: no aplica · M: obligatorio · L: obligatorio
> **Para qué sirve:** Cómo está construido el sistema y por qué. Las decisiones importantes se guardan como ADR cortos para no volver a discutirlas.
> Los textos entre corchetes son instrucciones: bórralos al rellenar. Si el documento no aplica, pon al principio el bloque `> **No aplica — <motivo en una línea>.** Decidido el <fecha>; revisar si cambia el alcance.` en lugar de borrarlo.

## Historial de cambios

| Versión | Fecha | Autor | Cambio | PR |
|---|---|---|---|---|
| 0.1.0 | AAAA-MM-DD | [agente] | Plantilla inicial | |

## Vista general

[Diagrama de contexto y de contenedores en Mermaid (ver `13`). Una frase por componente.]

## Stack y perfiles elegidos

[Perfil de back, front, móvil e infraestructura (los mismos de `.claude/factory.json`) y la versión de cada runtime.]

| Capa | Tecnología | Versión | Motivo |
|---|---|---|---|
| |  |  |  |


## Estructura de repos y carpetas

[Un repo o varios, qué vive en cada uno y la regla de capas (handler -> servicio -> acceso a datos).]

## Entornos y despliegue

[dev, staging, producción: dónde corre cada uno, cómo se despliega y qué rama lo alimenta.]

| Entorno | Rama | URL (en Project specifics, no aquí si es sensible) | Cómo se despliega |
|---|---|---|---|
| |  |  |  |


## Integraciones externas

[Servicios de terceros, autenticación, correo, pagos, IA. Cada una con su dueño, su límite de uso y su plan si cae.]

| Sistema | Para qué | Protocolo | Credenciales (dónde viven) | Si cae |
|---|---|---|---|---|
| |  |  |  |  |


## Requisitos no funcionales

[Rendimiento, escalado, observabilidad (logs, métricas, alertas), backups y recuperación.]

## Registro de decisiones (ADR)

[Un ADR por decisión que sería caro revertir. Numeración `ADR-NNN`, nunca se borran: se marcan 'Reemplazado por'.]

| ADR | Título | Estado | Fecha |
|---|---|---|---|
| |  |  |  |

#### Plantilla de ADR

```markdown
### ADR-NNN — Título corto
- **Estado:** propuesto | aceptado | reemplazado por ADR-MMM
- **Fecha:** AAAA-MM-DD · **Decide:** [persona]
- **Contexto:** [fuerzas y restricciones, en pocas líneas]
- **Opciones:** [A, B, C con pros y contras]
- **Decisión:** [qué se elige y por qué]
- **Consecuencias:** [qué se gana, qué se paga, qué queda abierto]
```
