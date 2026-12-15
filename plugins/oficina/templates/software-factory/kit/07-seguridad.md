# 07 — Seguridad y privacidad

> **Versión:** 0.1.0 · **Estado:** plantilla sin rellenar · **Responsable:** Aegis · **Fase:** 4. Seguridad
> **Requerido por tamaño:** S: no aplica · M: obligatorio · L: obligatorio
> **Para qué sirve:** Modelo de amenazas, controles con ID y tratamiento de datos personales. Es la referencia de Lens y Aegis en cada revisión.
> Los textos entre corchetes son instrucciones: bórralos al rellenar. Si el documento no aplica, pon al principio el bloque `> **No aplica — <motivo en una línea>.** Decidido el <fecha>; revisar si cambia el alcance.` en lugar de borrarlo.

## Historial de cambios

| Versión | Fecha | Autor | Cambio | PR |
|---|---|---|---|---|
| 0.1.0 | AAAA-MM-DD | [agente] | Plantilla inicial | |

## Activos y clasificación de datos

[Qué hay que proteger y su sensibilidad.]

| Activo / dato | Clasificación (público/interno/confidencial) | PII | Dónde vive | Quién accede |
|---|---|---|---|---|
| |  |  |  |  |


## Modelo de amenazas

[Por frontera de confianza, amenazas STRIDE y su mitigación.]

| ID | Amenaza | Vector | Impacto | Probabilidad | Mitigación (`SEC-*`) | Estado |
|---|---|---|---|---|---|---|
| |  |  |  |  |  |  |


## Controles (`SEC-*`)

[Requisitos verificables. Cada uno se prueba o se revisa; sin evidencia no está cumplido.]

| ID | Control | Cómo se verifica | Responsable | Estado |
|---|---|---|---|---|
| |  |  |  |  |


## Autenticación, autorización y sesiones

[Solución probada (no propia), expiración, rotación, MFA, comprobación de propiedad del recurso en el servidor.]

## Secretos y configuración

[Variables de entorno documentadas en `.env.example`; nunca en código, logs ni bundles del cliente; mínimo privilegio; rotación.]

## Privacidad

[Mapa de datos personales, base legal o consentimiento, minimización, retención, derechos de acceso/borrado, subencargados.]

| Dato personal | Finalidad | Base | Retención | Borrado |
|---|---|---|---|---|
| |  |  |  |  |


## Dependencias y cadena de suministro

[Auditoría de dependencias, gitleaks, SAST, Checkov si hay IaC, y qué bloquea el merge.]

## Registro, auditoría y respuesta a incidentes

[Qué se audita (sin PII ni secretos en logs), alertas y a quién se avisa.]
