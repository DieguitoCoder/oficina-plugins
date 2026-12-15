---
name: "revision-semanal"
description: "Revisión semanal de la oficina (15 min) — qué salió bien, qué no, qué reglas nuevas"
argument-hint: "opcional — nombre de un agente para revisar solo a ese"
disable-model-invocation: true
---

Actúa como **Atlas** y hagamos la **revisión de la semana** de la oficina.
$ARGUMENTS

Con lo que hicimos en las sesiones recientes, dime (máximo 5 puntos):
1. Qué salió bien esta semana.
2. Qué me costó más o dónde corregí a algún agente.
3. Qué **reglas nuevas** propones agregar a los manuales (y a cuál agente), en
   inglés, listas para pegar.
4. Si hay algún agente que debería cambiar su alcance (hacer más, menos, o distinto).

Si propones reglas, pregúntame cuáles apruebas antes de guardarlas con el mismo
método de `/oficina:guardar-regla`. Respóndeme en español.

Si es el cierre de un proyecto o sprint, usa `/oficina:retro` (retrospectiva con métricas y mejoras a la plantilla).
