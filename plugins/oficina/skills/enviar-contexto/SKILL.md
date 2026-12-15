---
name: "enviar-contexto"
description: "Envía el contexto de un proyecto (plan, tareas, chat de Atlas) a tu repo privado para continuarlo en el otro PC"
argument-hint: "proyecto (nombre, id corto o \"actual\")"
disable-model-invocation: true
---

Vamos a enviar el contexto del proyecto al repositorio privado `oficina-contexto`
de tu cuenta personal (una sola vez por proyecto; el otro PC lo trae después).

Proyecto pedido: $ARGUMENTS (si está vacío, usa "actual").

Haz esto:
1. Confirma en una línea qué proyecto vas a enviar y que irá a tu repo **privado** (los
   secretos se ocultan solos antes de subir).
2. Ejecuta (desde la raíz del repo):
   `node apps/cockpit/scripts/oficina-sync.mjs send "<proyecto>"`
   La herramienta usa la oficina si está abierta; si no, el motor directo.
3. Interpreta la salida según el código de salida:
   - `0`: cuéntame en español qué se envió (n.º de envío, mensajes, secretos ocultados si hay).
   - `2` (conflicto): explica qué archivos cambiaron en los dos PCs y pregunta cuál opción
     prefiero: `keep_mine`, `take_theirs` o `merge`. **No elijas tú.** Con mi respuesta ejecuta
     `node apps/cockpit/scripts/oficina-sync.mjs resolve "<proyecto>" <opcion>`.
   - `3` (bloqueado): dime dónde está el secreto (la salida nunca trae el valor) o que el
     repo no es privado, y qué debo hacer. No intentes saltarte el bloqueo.
   - `1`: muestra el error en español y la acción sugerida (por ejemplo conectar la cuenta con `gh auth login`).

Nunca leas ni imprimas tokens; nunca ejecutes `git push` a mano para esto.
