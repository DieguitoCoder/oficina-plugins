---
name: "vigilante"
description: "Instala el vigilante de PRs — sondeo en segundo plano y revisión periódica de PRs/commits nuevos de los repos de factory.json"
argument-hint: "opcional — repos concretos o intervalo (por defecto 10m)"
disable-model-invocation: true
---

Actúa como **Atlas** y deja instalado el **vigilante de PRs** de este proyecto.
$ARGUMENTS

Lee `.claude/factory.json` (repos a vigilar, revisores humanos, equipos a quitar). Si no existe o
no lista repos, pregúntame cuáles y no sigas sin eso. Solo repos que yo haya listado; **nunca**
repos de otros proyectos.

Todo el vigilante es **solo lectura** (`gh pr list/view/diff`, `gh run list`, `git fetch`): no
publica, no aprueba, no mergea.

1. **Sondeo en segundo plano.** Lanza con `run_in_background` un bucle que cada ~2 minutos
   consulte, por repo, los PR abiertos (número, `headRefOid`, `updatedAt`, estado de CI) y los
   commits nuevos de las ramas vigiladas, guarde el último estado en un archivo dentro de
   `.vigilante/` (git-ignorado, sin secretos; **no** en `.claude/`, que protegen los hooks y pediría confirmación
   en cada ciclo; si el proyecto no ignora `.vigilante/`, añádelo al `.gitignore` o usa el directorio temporal del sistema)
   y **termine en cuanto detecte un cambio**
   (PR nuevo, commit nuevo en un PR, CI cambió de estado). Al terminar, el sistema te avisa.
2. **Revisión periódica.** Programa con `/loop 10m` (o el intervalo pedido) una tarea que revise
   lo nuevo desde la última pasada: PR/commits nuevos → resumen y, para PR de **otro dueño**,
   propón `/oficina:revisar-pr <repo> <n>` (no lo publiques solo). Para PR propios, avisa del estado de CI
   y de revisiones recibidas.
3. **Relanzado.** Cada vez que el sondeo termine por una detección: atiende el cambio y **vuelve a
   lanzar el sondeo** (un solo sondeo vivo a la vez; comprueba que no haya otro antes).
4. **Cuando no cambió nada**, responde **una sola línea corta** ("Sin novedades en <repos>") y
   nada más.
5. Los hooks de la plantilla (`SessionStart`) pueden recordar relanzarlo al abrir sesión; si no
   están instalados, dímelo y recuérdame ejecutar `/oficina:vigilante` al empezar el día. Un vigilante
   vive solo mientras la sesión esté abierta; no lo prometas persistente.

Confirma al final qué quedó corriendo (sondeo, intervalo del bucle) y cómo detenerlo.
Respóndeme en español.
