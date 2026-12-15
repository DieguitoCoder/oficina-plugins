---
name: "traer-contexto"
description: "Trae a este PC el contexto de un proyecto (aunque no lo tengas) y clona su código para seguir trabajando"
argument-hint: "proyecto (nombre o id corto) | --list"
disable-model-invocation: true
---

Vamos a traer a este PC un proyecto desde el repo privado `oficina-contexto`.

Proyecto pedido: $ARGUMENTS

Haz esto:
1. Si no indiqué proyecto o dije "lista"/`--list`, ejecuta
   `node apps/cockpit/scripts/oficina-sync.mjs bring --list`, muéstrame los proyectos
   (marca los que NO están en este PC) y pregúntame cuál traer.
2. Ejecuta (desde la raíz del repo):
   `node apps/cockpit/scripts/oficina-sync.mjs bring "<proyecto>"`
3. Interpreta la salida:
   - `0`: dime en español qué se trajo (mensajes, plan, tareas) y qué pasó con el **código**
     (clonado / ya estaba / no tiene repo / no se pudo y por qué). Aclara que Atlas continúa
     releyendo el historial importado (la sesión de Claude no viaja entre PCs).
   - `2` (conflicto): explica los archivos en conflicto y pregúntame: `keep_mine`,
     `take_theirs` o `merge`. **No elijas tú.** Luego
     `node apps/cockpit/scripts/oficina-sync.mjs resolve "<proyecto>" <opcion>`.
   - `1`: error en español con la acción sugerida.
4. Recuerda que los secretos no viajan (se ocultaron al enviar): si hace falta una clave,
   hay que volver a ponerla en este PC.

Nunca leas ni imprimas tokens.
