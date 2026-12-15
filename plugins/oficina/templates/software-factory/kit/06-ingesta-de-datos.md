# 06 — Ingesta de datos

> **Versión:** 0.1.0 · **Estado:** plantilla sin rellenar · **Responsable:** Quartz + Forge · **Fase:** 3. Datos
> **Requerido por tamaño:** S: no aplica · M: si aplica · L: si aplica
> **Para qué sirve:** Cómo entran datos externos (archivos, APIs, formularios masivos): validación, normalización, errores y trazabilidad. Si el proyecto no ingiere datos, pon el bloque `No aplica — <motivo>` al principio del documento.
> Los textos entre corchetes son instrucciones: bórralos al rellenar. Si el documento no aplica, pon al principio el bloque `> **No aplica — <motivo en una línea>.** Decidido el <fecha>; revisar si cambia el alcance.` en lugar de borrarlo.

## Historial de cambios

| Versión | Fecha | Autor | Cambio | PR |
|---|---|---|---|---|
| 0.1.0 | AAAA-MM-DD | [agente] | Plantilla inicial | |

## Fuentes

[Cada origen de datos, su formato, su frecuencia y quién es responsable de ella.]

| Fuente | Formato | Frecuencia | Dueño | Volumen estimado |
|---|---|---|---|---|
| |  |  |  |  |


## Reglas de ingesta

[`ING-NN`: validaciones, normalizaciones, deduplicación, qué se rechaza y qué se corrige.]

| ID | Regla | Acción si falla (rechazar/advertir/corregir) | Test |
|---|---|---|---|
| |  |  |  |


## Mapeo de campos

[Origen -> destino con transformación.]

| Campo origen | Campo destino | Transformación | Obligatorio |
|---|---|---|---|
| |  |  |  |


## Errores, reintentos e idempotencia

[Cargas repetidas no duplican datos; los errores se reportan por fila con motivo accionable; los trabajos largos corren en segundo plano.]

## Trazabilidad y retención

[Qué se registra de cada carga (quién, cuándo, hash, resultado) y cuánto se conserva el archivo original.]

## Muestras de prueba

[Archivos sintéticos o anonimizados en `tests/`. Nunca datos reales en el repositorio.]
