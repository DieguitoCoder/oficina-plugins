# 04 — Contrato de la API

> **Versión:** 0.1.0 · **Estado:** plantilla sin rellenar · **Responsable:** Orion + Forge (aprueban ambos lados) · **Fase:** 5. Contrato
> **Requerido por tamaño:** S: no aplica · M: si aplica · L: obligatorio
> **Para qué sirve:** Única interfaz entre las partes que se hablan (front y back, app y API, servicio y servicio). Si hay un solo componente, pon el bloque `No aplica — <motivo>` al principio del documento.
> Los textos entre corchetes son instrucciones: bórralos al rellenar. Si el documento no aplica, pon al principio el bloque `> **No aplica — <motivo en una línea>.** Decidido el <fecha>; revisar si cambia el alcance.` en lugar de borrarlo.

## Historial de cambios

| Versión | Fecha | Autor | Cambio | PR |
|---|---|---|---|---|
| 0.1.0 | AAAA-MM-DD | [agente] | Plantilla inicial | |

## Fuente del contrato

[Archivo versionado (`contracts/openapi.json`, esquema GraphQL o tipos compartidos), cómo se genera y quién lo consume.]

## Versionado y cambios incompatibles

[SemVer del contrato. Cada PR que lo toca lleva la etiqueta `contrato` (y `breaking` si rompe) y pasa por `scripts/check_breaking.sh`. El número lo asigna el PR al entrar, no la rama al nacer.]

| Versión | Fecha | PR | Cambio | Breaking (sí/no) |
|---|---|---|---|---|
| |  |  |  |  |


## Convenciones

[Formato de sobre de respuesta, paginación, filtros, ordenación, formato de fechas, idempotencia en escrituras reintentables, límites de tasa.]

## Errores

[Forma única de error y catálogo de códigos. Nunca se filtran trazas ni detalles internos.]

| Código HTTP | `code` | Cuándo | Mensaje para el usuario |
|---|---|---|---|
| |  |  |  |


## Autenticación y autorización

[Cómo se identifica el cliente y qué comprueba cada ruta (sesión y propiedad del recurso). Enlaza a `07`.]

## Endpoints

[Una fila por ruta; el detalle de payloads vive en el contrato, no se duplica aquí.]

| Método y ruta | Propósito | Auth / rol | HU | Estado (planificado/hecho) |
|---|---|---|---|---|
| |  |  |  |  |


## Compatibilidad del consumidor

[Qué versión del contrato espera cada cliente y cómo se comprueba en CI (`contract-check`).]
