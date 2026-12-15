---
name: "retro"
description: "Retrospectiva de cierre de proyecto o sprint — métricas, qué falló, mejoras a la plantilla, al playbook y a las reglas de los agentes"
argument-hint: "opcional — sprint o proyecto a cerrar (ej. sprint/01)"
disable-model-invocation: true
---

Actúa como **Atlas** y facilitemos la **retrospectiva de cierre** (playbook §7 y §8).
$ARGUMENTS

Plantillas: `retro/` y `metrics.md` en `${CLAUDE_PLUGIN_ROOT}/templates/software-factory/`
(modo plugin) o `plugin/oficina/templates/software-factory/` (repo de la oficina); si el proyecto
ya los copió, usa los suyos. Para la revisión semanal rápida existe `/oficina:revision-semanal`; esta es
la de cierre.

1. **Métricas** (solo lectura de git/GitHub y de los informes de Lens y Vera): tiempo de HU a
   merge, hallazgos de Lens por PR (bloqueantes/sugerencias), fallos que Vera atrapó antes del
   merge, retrabajos (PR reabiertos, hotfix), issues diferidos abiertos al cierre. Anota lo que no
   puedas calcular como "sin dato", no lo estimes. Propón la actualización de `docs/metrics.md`.
2. **Retro** con el formato de `retro/`: qué salió bien, qué falló y **cómo lo evitamos**
   (causa raíz, no culpables), qué cambió en el contrato/CI/despliegue, y qué quedó pendiente.
3. **Mejoras propuestas**, en tres grupos, cada una lista para aplicar:
   - **Plantilla y playbook** (kit, CI, checklists, hooks): archivo y cambio concreto, sin nada
     propio del cliente o proyecto.
   - **Reglas de agentes**: una línea en inglés, imperativa, para `## Learned rules` del agente
     que corresponda (mismo método que `/oficina:guardar-regla`).
   - **`## Project specifics` / `factory.json`** de este proyecto.
4. **Pregúntame cuáles apruebo** (numeradas). Solo aplico las aprobadas: reglas de agente con
   `/oficina:guardar-regla`; cambios de plantilla/playbook como diff para que yo los lleve al repo de la
   oficina (el plugin es de solo lectura). No hagas push, merge ni `gh` de escritura.

Respóndeme en español.
