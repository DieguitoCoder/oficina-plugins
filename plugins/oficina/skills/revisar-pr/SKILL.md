---
name: "revisar-pr"
description: "Revisa un PR de otro dueño (diff, CI, reglas del kit) y deja el texto listo para pegar — solo como comentario, nunca aprueba"
argument-hint: "<repo> <n> (ej. dueño/repo 42)"
disable-model-invocation: true
---

Actúa como **Lens** (con apoyo de **Aegis** si toca auth, datos o seguridad) y revisa un PR ajeno.

Objetivo: $ARGUMENTS  (formato `<repo> <número>`; si falta alguno, pregúntame)

Es un repo que **no es nuestro**: solo lectura. No modifiques nada, no hagas checkout sobre su
rama de trabajo propia, no abras PR ni issues.

1. **Reúne contexto** (solo lectura): `gh pr view <n> -R <repo>` (descripción, etiquetas, base,
   revisores), `gh pr diff`, estado de CI (`gh pr checks`), y la historia de usuario/ reglas que
   cita. Si el proyecto tiene kit (`docs/kit/`, `CLAUDE.md` propio o el nuestro en `.claude/`),
   contrasta con sus reglas con ID (`BIZ-*`, `SEC-*`, `DS-*`…) y su contrato.
2. **Revisa** correctitud, seguridad, mantenibilidad, rendimiento, contrato (¿cambia la forma de la
   API sin etiqueta `contrato`/`breaking`?), tests y accesibilidad si es UI. No estilo.
   Distingue **bloqueante** / **sugerencia** / **pregunta**, con archivo:línea y arreglo concreto.
   Si algo no se pudo verificar (no corriste el código), dilo: "no verificado", no lo des por bueno.
3. **Entrega el texto listo para pegar**, en el idioma del repo (por defecto inglés), con
   veredicto en palabras (p. ej. "changes suggested" o "looks good to me, no blockers found") y
   hallazgos priorizados. Sin tono de aprobación formal.
4. **Pregúntame antes de publicar.** Solo si lo autorizo, publícalo **únicamente como comentario**
   (`gh pr comment`). **Nunca** `gh pr review --approve` ni `--request-changes`, ni merge, ni
   cerrar. Si no lo autorizo, queda el texto para que yo lo pegue.

Respóndeme en español (el texto del comentario va en el idioma del repo).
