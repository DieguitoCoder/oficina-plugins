# 10 — Flujo de git y colaboración

> **Versión:** 0.1.0 · **Estado:** plantilla sin rellenar · **Responsable:** Rex · **Fase:** 6. Repos y flujo
> **Requerido por tamaño:** S: si aplica · M: obligatorio · L: obligatorio
> **Para qué sirve:** Ramas, commits, PR, revisores y quién hace qué. Lo que cambia por proyecto se declara aquí y en `.claude/factory.json`.
> Los textos entre corchetes son instrucciones: bórralos al rellenar. Si el documento no aplica, pon al principio el bloque `> **No aplica — <motivo en una línea>.** Decidido el <fecha>; revisar si cambia el alcance.` en lugar de borrarlo.

## Historial de cambios

| Versión | Fecha | Autor | Cambio | PR |
|---|---|---|---|---|
| 0.1.0 | AAAA-MM-DD | [agente] | Plantilla inicial | |

## Repos y roles

[Los mismos de `factory.json` (`repos`).]

| Repo | Rol (back/front/infra/docs) | Dueño | Rama de integración | Rama de release |
|---|---|---|---|---|
| |  |  |  |  |


## Ramas

[Nivel L: `feature/<HU> -> sprint/NN -> dev -> main`. Niveles S y M: `feature -> main` con staging. Nombre: `feat/hu-NNN-descripcion`. Una rama por HU, en un worktree aislado.]

## Commits

[Conventional Commits con el ID de la HU: `feat(scope): resumen (HU-NNN)`. Atómicos. Nunca `--no-verify`.]

## Pull requests

[Menos de 400 líneas, plantilla de PR completa, etiquetas `contrato`/`breaking`, sección 'Revisión' con lo arreglado en el PR; los hallazgos diferidos van a issue.]

## Revisión y merge

[Lens y Vera en verde antes de abrir el PR. Revisores humanos y equipos a quitar según `factory.json`. **El dueño mergea.** Los releases se mergean con merge commit, nunca con squash.]

## Protección de ramas

[Reglas de protección acordadas (revisiones requeridas, checks obligatorios, sin force push).]

| Rama | Reglas | Quién las configura |
|---|---|---|
| |  |  |


## Releases y versionado

[SemVer, changelog, tags (solo con aprobación del dueño) y checklists de `docs/checklists/`.]
