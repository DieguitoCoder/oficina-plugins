# 03 — Modelo de datos

> **Versión:** 0.1.0 · **Estado:** plantilla sin rellenar · **Responsable:** Quartz · **Fase:** 3. Datos
> **Requerido por tamaño:** S: no aplica · M: obligatorio · L: obligatorio
> **Para qué sirve:** Tablas, relaciones, aislamiento entre inquilinos o usuarios, índices y política de migraciones.
> Los textos entre corchetes son instrucciones: bórralos al rellenar. Si el documento no aplica, pon al principio el bloque `> **No aplica — <motivo en una línea>.** Decidido el <fecha>; revisar si cambia el alcance.` en lugar de borrarlo.

## Historial de cambios

| Versión | Fecha | Autor | Cambio | PR |
|---|---|---|---|---|
| 0.1.0 | AAAA-MM-DD | [agente] | Plantilla inicial | |

## Diagrama entidad-relación

[`erDiagram` de Mermaid con las entidades y relaciones principales.]

## Entidades

[Una fila por tabla o colección.]

| Entidad | Propósito | Dueño de los datos | Contiene PII (sí/no) | Retención |
|---|---|---|---|---|
| |  |  |  |  |


## Columnas y restricciones

[Por entidad: tipo, nulabilidad, claves, `CHECK`, unicidad. Mantén la tabla corta; el detalle vive en las migraciones.]

| Entidad.columna | Tipo | Restricciones | Regla (`BIZ-*`/`SEC-*`) |
|---|---|---|---|
| |  |  |  |


## Aislamiento y permisos

[Cómo se separan los datos entre inquilinos o usuarios (RLS, filtro por tenant en servicio) y qué rol de base de datos usa la aplicación (mínimo privilegio).]

## Índices y rendimiento

[Consultas críticas, su índice y el `EXPLAIN` que lo justifica.]

| Consulta | Índice | Evidencia |
|---|---|---|
| |  |  |


## Migraciones

[Herramienta, convención de nombres, una sola cabeza en cada rama, cómo se prueba contra una base de pruebas real, plan de reversa y qué `head` debe quedar en cada entorno.]

## Datos de prueba y semillas

[Qué datos sintéticos existen. Nunca datos reales.]
