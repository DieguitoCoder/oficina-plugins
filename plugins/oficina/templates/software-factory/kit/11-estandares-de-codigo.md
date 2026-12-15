# 11 — Estándares de código y Definition of Done

> **Versión:** 0.1.0 · **Estado:** plantilla sin rellenar · **Responsable:** Ford (CI) + Lens (criterios) · **Fase:** 7. CI e IaC
> **Requerido por tamaño:** S: obligatorio · M: obligatorio · L: obligatorio
> **Para qué sirve:** Cómo se escribe, prueba y entrega el código, y cuándo una HU está terminada.
> Los textos entre corchetes son instrucciones: bórralos al rellenar. Si el documento no aplica, pon al principio el bloque `> **No aplica — <motivo en una línea>.** Decidido el <fecha>; revisar si cambia el alcance.` en lugar de borrarlo.

## Historial de cambios

| Versión | Fecha | Autor | Cambio | PR |
|---|---|---|---|---|
| 0.1.0 | AAAA-MM-DD | [agente] | Plantilla inicial | |

## Comandos de calidad

[Los comandos exactos del perfil elegido. Vera los corre tal cual.]

| Para qué | Comando | Dónde corre (local/CI) |
|---|---|---|
| |  |  |


## Estilo y capas

[Linter, formateador, tipos estrictos y regla de capas (handler -> servicio -> acceso a datos). Sin N+1, sin lógica en handlers.]

## Pruebas

[Pirámide: unitarias, integración (con base real en contenedor), E2E de los flujos críticos. Cobertura mínima: [N]%. Cada regla `BIZ-*`/`SEC-*` tiene al menos un test que cita su ID.]

## Gates de CI

[Lint, tipos, tests, build, contrato, migraciones con una sola cabeza, secretos (gitleaks), IaC (Checkov), dependencias y SAST.]

| Gate | Herramienta | Bloquea el merge |
|---|---|---|
| |  |  |


## Accesibilidad, SEO y rendimiento (si hay UI)

[WCAG 2.1 AA, presupuesto de rendimiento, metadatos.]

## Logs, errores y secretos

[Logs estructurados sin PII ni secretos; errores tipados y seguros; secretos solo en variables de entorno.]

## Definition of Done

[Una HU está terminada solo si TODO esto se cumple. Se copia a la plantilla de PR.]

- [ ] Criterios de aceptación de la HU cumplidos y cada regla citada tiene test.
- [ ] Lint, tipos, tests y build en verde en CI.
- [ ] Si cambia la API: contrato regenerado, `check_breaking` ejecutado y etiquetas puestas.
- [ ] Sin secretos, sin `.env*`, `.env.example` actualizado si hay variables nuevas.
- [ ] Lens revisó el diff: sin bloqueantes abiertos; los diferidos están en issues.
- [ ] Vera entregó evidencia del gate; nada queda 'no verificado'.
- [ ] Documentación y kit actualizados en el mismo PR.
- [ ] PR pequeño (menos de 400 líneas), con sección 'Revisión'.
