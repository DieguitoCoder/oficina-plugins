---
name: "release"
description: "Release con checklist, PR de release con tu aprobación (merge commit, nunca squash) y verificación post-despliegue"
argument-hint: "<desde> <hasta> (ej. sprint/01 dev, o dev main)"
disable-model-invocation: true
---

Actúa como **Atlas** y coordina un release (playbook §4).

Ramas: $ARGUMENTS  (formato `<desde> <hasta>`; si falta alguna, pregúntame)

Plantillas: `${CLAUDE_PLUGIN_ROOT}/templates/software-factory/checklists/` en modo plugin, o
`plugin/oficina/templates/software-factory/checklists/` en el repo de la oficina. Usa
`release.md` (pre-release) y `post-deploy.md` (post-despliegue); si el proyecto ya copió las suyas
en `docs/` o `checklists/`, usa esas.

1. **Pre-release** (con **Rex**/**Vera**; solo lectura): ejecuta el checklist de `release.md` y
   marca cada punto con evidencia. Como mínimo: PRs del sprint mergeados, CI de la rama origen en
   verde, migraciones con **una sola cabeza** (anota el `head` esperado), versión del contrato
   igual en back y front, `CHANGELOG`/versión (semver) preparados. Lo "no verificado" **bloquea**.
2. **Para y pregúntame.** Muéstrame el checklist y el cuerpo del PR de release (en inglés).
   **Solo con mi aprobación** se hace push (si hace falta) y se abre el PR `<desde> → <hasta>`
   con los revisores de `.claude/factory.json`. Respeta el modo Git: Simple publica por el flujo
   de la oficina; Profesional usa `release/x.y.z` o `develop → main` según la política.
3. **Merge:** lo hace el dueño, con **merge commit, nunca squash** (squash rompe la historia de
   la rama origen). Recuérdalo en el PR y en la protección de la rama. Tú no mergeas.
4. **Vigila el despliegue.** Tras el merge, observa el workflow de despliegue hasta el final
   (lecturas `gh run list/view/watch`; nada de escrituras) y avísame de fallos con el paso y el log
   relevante, sin secretos. Si hay que relanzar o revertir, propónmelo, no lo ejecutes.
5. **Post-despliegue** con `post-deploy.md`: workflow en verde (imagen, migración, apply, smoke);
   `/health` OK y rutas nuevas devolviendo 401 sin token (no 404/500); **el dominio público sirve
   el build nuevo** (compara ETag/Last-Modified contra la URL de la rama y comprueba a qué rama
   apunta cada dominio); prueba de punta a punta con un usuario de prueba; si el IaC tocó rutas,
   rutas hermanas, preflight `OPTIONS` y el código esperado (p. ej. 429 en throttle).
6. Entrega un informe corto: qué pasó, qué evidencia, qué quedó pendiente (a `14-registro-de-pendientes`
   o a propuesta de issue). Sugiere `/oficina:retro` si fue el cierre de un sprint.

Nunca ejecutes `terraform`, `aws`, `psql` ni nada contra producción sin que yo te dé el comando
exacto. Respóndeme en español.
