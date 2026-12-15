---
name: "hu"
description: "Ciclo completo de una historia de usuario — worktree aislado, Forge/Nova/Titan, Lens, Vera y PR con aprobación del dueño"
argument-hint: "id de la HU (ej. HU-012)"
disable-model-invocation: true
---

Actúa como **Atlas** y coordina el ciclo de una HU (playbook §3).

HU: $ARGUMENTS

Lee `CLAUDE.md` (no negociables), `.claude/factory.json` (repos, revisores, ramas), la HU en
`docs/kit/08-historias-de-usuario` y las reglas que cita (`BIZ-*`, `SEC-*`, `DS-*`, `ING-*`),
más `04-contrato-api` si toca la API. Si falta algo o no está decidido, **detente y pregunta**
(y anótalo en `14-registro-de-pendientes`); no inventes.

1. **Worktree aislado.** Pide a **Rex** crear la rama de la HU (`feature/<HU>-<slug>` en modo
   Profesional; la rama de trabajo habitual en Simple) en un worktree `wt/<repo>-<hu>` fuera del
   árbol principal. Nunca trabajes sobre la rama compartida. Si el repo no es nuestro, para y avisa.
2. **Brief** al implementador (`oficina:forge` backend/scripts, `oficina:nova` web, `oficina:titan` móvil/escritorio,
   `oficina:cortex` si es IA): la HU, **los IDs de regla que cita**, criterios Gherkin, el worktree y lo
   que **no debe tocar** (IaC y workflows van en PR aparte). Pide tests y docstrings. Si cambia la
   forma de la API, regenera el contrato en el mismo PR (etiquetas `contrato`, y `breaking` si lo es).
3. **Implementación** con commits atómicos (Conventional Commits + id de HU, vía **Rex**).
4. **Lens** revisa el diff. Bloqueantes → vuelven al implementador → Lens re-revisa. Las
   sugerencias que no se arreglan en el PR se preparan como **propuestas de issue** (título,
   severidad, pasos, esperado/actual): me las muestras y solo las creo si yo lo autorizo.
5. **Vera** corre el gate completo del proyecto (lint, tipos, capas, tests, cobertura, build,
   contrato y `check_breaking`, gitleaks, IaC si hay) y entrega **evidencia**. Todo punto
   "no verificado" **bloquea**: no hay PR hasta que corra en verde.
6. **Pregúntame antes de publicar.** Con Lens y Vera en verde, muéstrame: rama, resumen del diff,
   veredictos y el texto del PR. Solo con mi OK: push de la rama (nunca forzado) y PR hacia la
   base de `factory.json` con: etiquetas `contrato`/`breaking` si aplican, sección **"Revisión"**
   con lo arreglado en el PR, issues diferidos enlazados, quitar los revisores automáticos que
   `factory.json` marque y asignar los revisores humanos. Si estamos en modo Simple, usa el flujo
   de publicación de la oficina en lugar de hacerlo a mano.
7. **El dueño mergea.** Tú no. El **número de versión del contrato lo asigna el merge**, no la
   rama: si dos PR proponen la misma versión, el que entra segundo se renumera (rebase + bump +
   historial del kit). Avísame cuando toque.

Reglas duras: nadie aprueba su propio trabajo; sin push, merge ni `gh` de escritura sin mi
autorización explícita. Respóndeme en español.
