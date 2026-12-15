# Playbook de la Software Factory

> v0.2 — 2026-12-10 · Primer caso real: un portal B2B (back FastAPI + front Angular + AWS), sprint/01 → MVP.
> Para qué sirve: arrancar y llevar **cualquier proyecto de desarrollo** con la Oficina Agéntica: una landing, una web app, una API, una app móvil o de escritorio, un sistema con IA. Sirve para clientes, proyectos propios o de empresa, con cualquier stack. Se mejora con cada proyecto.
> Regla de diseño de este playbook: **nada de un cliente concreto vive aquí.** Lo propio de cada proyecto (dominios, personas, nube, stack) va en su `CLAUDE.md` (`## Project specifics`) y en `.claude/factory.json`.
> Dónde vive: este archivo es el borrador. Su destino es el repo fuente del plugin `oficina` (el privado), junto con la plantilla y los cambios del §5.

---

## 0. Cómo se adapta a cada proyecto

La estructura es la misma siempre: **kit como fuente de verdad, fases con su documento, roles separados, gates y el humano decide.** Lo que cambia es **cuánto** de ella se usa. `/nuevo-proyecto` pregunta el tipo y el tamaño y activa solo lo que aplica.

### 0.1 Por tamaño
| Nivel | Cuándo | Qué se usa |
|---|---|---|
| **S — ligero** | Landing, script, prototipo, 1–2 semanas | Kit mínimo (`01` visión, `08` HU, `11` estándares, `14` pendientes), una rama por tarea, Lens y Vera, CI con lint, build y tests |
| **M — estándar** | Web app o API propia, 1–3 meses | Lo anterior más arquitectura (`02`), datos (`03`), seguridad (`07`), diseño (`15`), contrato si hay front y back separados, y release a staging antes de producción |
| **L — completo** | Cliente o empresa, varios repos o personas, infraestructura propia | El kit completo (00–15), contrato con doble aprobación, IaC, `sprint → dev → main`, checklist post-despliegue y métricas |

### 0.2 Por tipo de proyecto
| Tipo | Agentes principales | Documentos que pesan más |
|---|---|---|
| Landing o sitio de marketing | Clio, Iris, Nova, Vera | `01`, `15-diseno-y-ux` (marca, tokens), SEO y accesibilidad en `11` |
| Web app (front + back) | Todos los de núcleo | `02`, `03`, `04` contrato, `07`, `15` |
| API o backend solo | Orion, Quartz, Forge, Aegis | `02`, `03`, `04`, `07` |
| App móvil o de escritorio | Titan, Iris, Forge | `02`, `15`, release por tienda o instalador en `10` |
| Sistema con IA (LLM, RAG, agentes) | Cortex, Orion, Aegis | `02`, `07` (prompt injection, datos), evaluaciones en `11` |
| Datos e ingesta | Quartz, Forge | `03`, `06-ingesta` (reglas `ING-*`) |

### 0.3 Por stack (perfiles de la plantilla)
La plantilla trae **perfiles** intercambiables. Cada uno incluye la estructura de carpetas, los comandos de calidad, la CI y el esqueleto de tests:
- **Back:** `python-fastapi`, `node-nest` / `node-express`, `nextjs-fullstack`.
- **Front:** `angular`, `react-vite`, `nextjs`.
- **Móvil y escritorio:** `expo`, `tauri` / `electron`.
- **Infraestructura:** `aws-lambda`, `vercel`, `railway` / `render` / `fly`, `docker-vps`, `ninguna`.

Los principios del §1 no dependen del perfil. Solo cambian las herramientas concretas: ruff/mypy o eslint/tsc, oasdiff o equivalente, Terraform o la plataforma.

---

## 1. Principios (qué hizo que funcionara)

1. **Una sola fuente de verdad desde el día uno.** El kit numerado `docs/kit/` va dentro del repo y se versiona por PR. Notion o cualquier otra herramienta es solo un espejo.
2. **Reglas con ID.** Cada regla de negocio, de seguridad, de ingesta o de diseño tiene un ID (`BIZ-*`, `SEC-*`, `ING-*`, `DS-*`; el prefijo de negocio lo elige cada proyecto) y cada historia también (`HU-*`). Código, tests y PR citan el ID. Si algo no está decidido, el agente **se detiene y pregunta** (`14-registro-de-pendientes`), nunca inventa.
3. **`CLAUDE.md` con no negociables.** Dice qué leer según la tarea, qué pueden hacer los agentes y qué nunca hacen sin aprobación del humano: push, merge, terraform, aws, bases reales, secretos y `.env*`.
4. **Roles separados y verificación independiente.** Forge construye, Lens revisa y Vera prueba con evidencia. Nadie aprueba su propio trabajo. **Lo que no se pudo verificar bloquea.**
5. **Contrato primero.** Cuando hay dos partes que se hablan (front y back, app y API, servicio y servicio), un contrato versionado (`openapi.json`, GraphQL schema o tipos compartidos) es la única interfaz. Cada cambio pasa por detección de *breaking changes*, lleva la etiqueta `contrato` (y `breaking` si lo es) y lo aprueban ambos lados.
6. **Diseño antes de pantalla.** Iris define el sistema de diseño (tokens, tipografía, componentes y estados) y los flujos antes de que Nova o Titan construyan. Las pantallas citan el componente o token, no inventan estilos.
7. **Gates automáticos en CI.** Lint, tipos, capas, cobertura, contrato, migraciones con una sola cabeza, secretos (gitleaks), IaC (Checkov), dependencias y SAST. Cada perfil trae las herramientas equivalentes.
8. **Flujo de git predecible.** Una rama por HU y PRs pequeños (menos de 400 líneas). El camino es `sprint/NN → dev → main` en nivel L, o `feature → main` con staging en S y M, y **el humano mergea**.
9. **El humano decide y los agentes ejecutan.** Lo irreversible, lo de negocio y lo que sale hacia afuera (push, merge, despliegue, datos reales) pasa por el dueño con el comando exacto.
10. **La infraestructura es del equipo.** IaC y workflows se cambian en PR aparte, nunca dentro de una HU de negocio, y pasan por la misma revisión.

## 2. Ciclo de vida de un proyecto

| Fase | Quién | Sale de aquí (en el kit) |
|---|---|---|
| 0. Kickoff | Clio | `01-vision-y-alcance`, `08-historias-de-usuario` (Gherkin), `14-registro-de-pendientes` |
| 1. Plan | Atlas | `09-plan-de-sprints`, HU priorizadas con su `[Owner]` |
| 2. Arquitectura | Orion | `02-arquitectura-tecnica` + ADRs, `13-flujos` (Mermaid) |
| 2b. Diseño | Iris | `15-diseno-y-ux`: dirección visual, design system (tokens, componentes y estados), flujos UX, tono del copy. Para el front: un *front-pack* (tokens exportables, specs de gráficos y de pantallas) |
| 3. Datos | Quartz | `03-modelo-de-datos` (RLS, índices, migraciones) |
| 4. Seguridad | Aegis | `07-seguridad` (`SEC-*`, modelo de amenazas, privacidad) |
| 5. Contrato | Orion + Forge | `04-contrato-api` + `contracts/openapi.json` v0.1.0 |
| 6. Repos y flujo | Rex | `10-flujo-git-y-colaboracion`, ramas, protección y plantillas de PR |
| 7. CI e IaC | Ford | `.github/workflows/`, `IaC/` y un `11-estandares` con Definition of Done |
| 8. Sprints | Forge / Nova, Lens, Vera | Ciclo diario (§3) |
| 9. Release | Dueño | `sprint → dev → main` con checklist post-despliegue (§4) |
| 10. Cierre | Atlas | Retrospectiva (§7) y mejoras a la plantilla |

**Regla de avance:** una fase no empieza hasta que la anterior deja su documento en el kit, revisado por el dueño. Las fases que no aplican al tipo o al tamaño (§0) se marcan como "no aplica" con el motivo, no se omiten en silencio. Las 2, 2b y 3 pueden correr en paralelo cuando no dependen entre sí.

## 3. Ciclo diario de una HU

1. **Brief** a Forge o Nova: la HU, las reglas que cita, el worktree aislado (`wt/<repo>-huNNN`) y lo que **no** debe tocar.
2. **Implementación** con tests y docstrings. Si cambia la forma de la API, se regenera el contrato en el mismo PR.
3. **Lens** revisa el diff. Si hay bloqueantes, vuelve a Forge. Las sugerencias que no se arreglan en el PR se convierten en issue de GitHub.
4. **Vera** corre el gate completo (lint, tipos, capas, tests, cobertura, contrato, `check_breaking`, gitleaks y Checkov si hay IaC) y entrega evidencia. Cualquier punto "no verificado" bloquea.
5. **Push y PR** a `sprint/NN` (solo con Lens y Vera en verde):
   - etiquetas `contrato` / `breaking` si aplican;
   - sección "Revisión" con lo que se arregló en el PR;
   - se quitan los revisores automáticos que no corresponden y se asigna el revisor humano.
6. **El dueño mergea.** Si el merge cambia la versión del contrato, se renumera la rama que entra después (ver §7).

## 4. Release y verificación post-despliegue

**Antes del release**
- [ ] Todos los PRs del sprint están mergeados y la CI de `sprint/NN` está en verde.
- [ ] La migración tiene una sola cabeza. Se anota qué `head` debe quedar en el entorno.
- [ ] La versión del contrato coincide en back y front.
- [ ] El PR de release se mergea con **merge commit, nunca squash**.

**Después del despliegue** (lo vigila un agente; nadie da por hecho que salió bien)
- [ ] El workflow de despliegue terminó en verde: imagen, migración, apply y smoke test.
- [ ] `/health` responde y las rutas nuevas devuelven 401 sin token, no 404 ni 500.
- [ ] **El dominio público sirve el build nuevo.** Se comparan ETag y Last-Modified contra la URL de la rama, y se comprueba a qué rama apunta cada dominio.
- [ ] Prueba de punta a punta con un usuario real de prueba: login, una pantalla con datos y una exportación.
- [ ] Cambios de IaC que tocan rutas: rutas hermanas, preflight `OPTIONS` y el código esperado (por ejemplo, 429 en el throttle).
- [ ] **Primer despliegue de cada entorno:**
  - hay un camino para sembrar la base sin acceso directo;
  - usuarios y maestros están sembrados y un admin entra de verdad por el dominio público;
  - la CSP incluye todos los hosts que usa el navegador, incluido el almacenamiento de subidas;
  - una carga se valida **y se publica** hasta verse en el tablero.

## 5. Qué construir en el plugin `oficina`

El plugin publicado (`DieguitoCoder/oficina-plugins`, v1.3.0) es **generado** desde el repo fuente privado. Todos los cambios se hacen en el repo fuente.

### 5.1 Plantilla de repo "software-factory-template"
- `docs/kit/` con los 16 documentos numerados (00–15, incluido `15-diseno-y-ux`). Cada uno trae sus secciones guía, un bloque de historial y ningún contenido de cliente. Incluye `plantillas/` (CLAUDE-back y CLAUDE-front) y `anexos/` vacío.
- `CLAUDE.md` genérico con las reglas del §1 y un bloque `## Project specifics` para cada proyecto.
- **Perfiles de stack** (§0.3): cada perfil aporta su esqueleto, comandos de calidad y jobs de CI; `/nuevo-proyecto` copia solo los elegidos.
- `.github/pull_request_template.md`, plantillas de issue (bug, hallazgo diferido, pendiente de negocio) y `CODEOWNERS`.
- `ci.yml` con los jobs `quality`, `contract`, `migrations`, `lockfile`, `image`, `iac` y `security`, parametrizados.
- `scripts/check_breaking.sh` (oasdiff en Docker), `scripts/check_checkov_report.sh` y `.ci/checkov` con su baseline justificado.
- `.gitleaksignore` con su formato `commit:file:rule:line` y una justificación obligatoria por línea.
- `tests/db_fixtures.py` con Postgres en testcontainers, `max_connections=300` y un pool por base.
- `.semgrep/rules.yml` con las reglas base.

### 5.2 Skills y comandos nuevos o ampliados
| Comando | Estado | Qué hace |
|---|---|---|
| `/nuevo-proyecto` | Existe, **hay que ampliarlo** | Hoy solo planifica con Atlas. Debe recorrer las fases 0–7 del §2 en orden, dejando cada documento en el kit antes de avanzar, y copiar la plantilla del §5.1 |
| `/hu <id>` | Nuevo | Ciclo del §3: worktree, brief a Forge o Nova, Lens, Vera y, tras la aprobación del dueño, push y PR |
| `/release <sprint>` | Nuevo | Abre `sprint → dev` con el checklist del §4 y vigila el despliegue hasta el smoke test |
| `/revisar-pr-front <n>` | Nuevo | Revisión publicada **solo como comentario, nunca como aprobación** |
| `/vigilante` | Nuevo | Vigilante de PRs instalable (front y back), persistente y con relanzamiento automático |
| `/retro` | Ampliar `revision-semanal` | Retrospectiva de cierre del §7 con propuestas para la plantilla |
| `/guardar-regla` | Existe | Sigue igual: cada corrección se convierte en regla en `## Learned rules` |

### 5.3 Hooks en lugar de promesas
Los hooks viven en el **proyecto**, no en el plugin (un `hooks.json` del plugin dispararía en todas las sesiones de todos los proyectos): la plantilla trae `_claude/hooks/` y `settings.hooks.json`, y `install-hooks.mjs` los copia, fusiona la configuración sin pisar la existente y ejecuta una **prueba de humo obligatoria** (un `git push` falso por el comando exacto configurado debe responder `ask`; si no, los guards están inertes y hay que avisar al dueño). Funcionan igual aunque cambie el modelo o la sesión.

**Requisito en Windows: Git for Windows (Git Bash).** Claude Code ejecuta los comandos de hook con el mismo shell que su herramienta Bash, y en Windows es Git Bash. Los comandos usan `$CLAUDE_PROJECT_DIR`, que solo se expande en un shell POSIX: con PowerShell o cmd fallarían con exit 1 y los guards quedarían inertes sin avisar.

Qué hacen:
- **PreToolUse (Bash):**
  - pide confirmación en `git push`, `gh pr merge`, `terraform`, `aws`, `psql` y `git reset --hard` sobre ramas compartidas;
  - bloquea `git add` de `.env*` (salvo `.env.example`).
- **PostToolUse (Bash `gh pr create`):** quita los revisores de equipo configurados por proyecto y asigna el revisor humano.
- **SessionStart:** relanza el vigilante de PRs y el cron de revisión, y muestra los pendientes del día (`/reporte-diario`).
- **Stop / SubagentStop (opcional):** si Vera reporta un punto "no verificado", recuerda que bloquea.

La configuración propia de cada proyecto (repos, revisores, equipos a quitar, ramas) va en un `.claude/factory.json` del proyecto, no en el plugin.

**Los hooks son una red de seguridad, no una garantía.** Cubren las formas habituales de ejecutar esos comandos y piden confirmación antes de tocar los archivos de política (`.claude/`, workflows de CI, hooks de git, `CODEOWNERS`, `.gitleaksignore`), pero no ven todo: leer secretos (`cat .env`), scripts arbitrarios que hacen push o despliegan, herramientas que no conocen. Los controles reales son la aprobación del dueño de cada comando exacto y la protección de ramas del remoto.

### 5.4 Reglas que hoy viven en memoria y deben pasar al plugin
- Push y PR solo con Lens y Vera aprobados; el dueño mergea.
- Lo no verificado bloquea.
- Los hallazgos diferidos van a issue; los arreglados en el PR van a la sección "Revisión".
- Las reviews del repo ajeno se publican como comentario, nunca como aprobación.
- Tras cada PR se quitan los revisores automáticos que el proyecto marque en `factory.json`.
- Las respuestas al dueño van en español.
- No se toca el repo de otro dueño.

## 6. Qué archivos del portal pasan a la plantilla

| Archivo en el back del portal | Cómo se generaliza |
|---|---|
| `docs/kit/00`–`14` | Se quita todo lo específico del cliente y quedan las secciones, las tablas vacías y el formato de IDs |
| `docs/kit/plantillas/CLAUDE-*.md`, `CLAUDE.md` | Las reglas genéricas van al §1; dominios, personas y fechas pasan a `Project specifics` |
| `docs/kit/anexos/A0-resumen-estandares-ti.md` | Se convierte en un anexo modelo de "estándares del cliente" |
| `.github/workflows/ci.yml` | Se queda igual, con las rutas y la versión de Python como variables |
| `AutoDev.yml` / `Dev.yml` / `prd.yaml` | Se vuelven plantillas de despliegue AWS Lambda con OIDC. Opcionales según el stack |
| `scripts/check_breaking.sh`, `check_checkov_report.sh`, `.ci/checkov` | Se copian tal cual |
| `.gitleaksignore`, `.semgrep/` | Se copian con el formato y sin las entradas del proyecto |
| `tests/db_fixtures.py` | Se copia con `max_connections=300` y la caché de engines por base |
| `app/core/` (ApiModel, envelope, errores, RLS) | Esqueleto "backend FastAPI modular". Opcional según el stack |
| `IaC/modules/backend` | Módulo de ejemplo (API Gateway, Lambda y throttling). Opcional |

**Nunca pasa a la plantilla:** datos de proveedores, golden samples reales, dominios, IDs de tenant o cliente, nombres de personas ni secretos.

## 7. Retrospectiva del portal (insumo inicial)

| Qué falló | Cómo lo evitamos |
|---|---|
| Los vigilantes de PR murieron al reiniciar el PC o la sesión | Hook `SessionStart` que los relanza y un vigilante como comando del plugin |
| El Postgres de pruebas se quedó sin conexiones | Plantilla con `max_connections=300` y un engine por base, cerrado al terminar la sesión |
| Dos ramas usaron la misma versión del contrato (0.9.0) | El número lo asigna el PR al entrar, no la rama al nacer. Quien mergea segundo renumera |
| El release del front se mergeó con squash | Los releases se mergean con merge commit. Se pone en el checklist y en la protección de la rama |
| El dominio de `.dev` apuntaba a la rama `main` de Amplify | El checklist de infraestructura verifica qué rama sirve cada dominio |
| Nadie revisó qué build servía el dominio tras el release | La verificación post-despliegue compara el build del dominio público con el de la rama |
| La fusión de documentos chocaba entre ramas (versiones del kit) | El historial del kit se versiona al mergear, igual que el contrato |
| Throttle de una ruta en API Gateway rompía el preflight `OPTIONS` (lo atrapó Lens) | Checklist de IaC: rutas explícitas necesitan `ANY`/`OPTIONS`; se prueba el preflight tras desplegar |
| Hubo falsos positivos de gitleaks (alfabeto de contraseñas) | `.gitleaksignore` con justificación por línea, revisada por Lens |
| El día de la demo nadie podía entrar: los usuarios nunca se sembraron en `.dev` y la base estaba en una VPC sin acceso para el equipo | Desde el primer despliegue hay acciones de seed en el job de migración más un workflow que las invoca. El checklist exige que un admin entre de verdad |
| El workflow de seed con `workflow_dispatch` no se podía lanzar: solo existía en `dev` y la rama por defecto era `main` | Los workflows de operación se disparan con un push de un archivo de pedido (sin secretos) a la rama del entorno |
| Las cargas fallaron por proveedores sin resolver: el maestro nunca se sembró en el entorno | El checklist exige sembrar los maestros antes de la primera carga. El seed del maestro va por el mismo puente |
| La CSP del front bloqueó la subida a S3: faltaba el host del bucket en `connect-src` aunque el kit lo pedía | El checklist prueba una subida real desde el dominio público. La CSP se revisa contra la lista de hosts del kit |
| Se esperaban datos en el tablero con las cargas solo validadas | El ensayo de la demo llega hasta publicar y ver los datos en pantalla |

## 8. Métricas por proyecto

| Métrica | De dónde sale | Qué ajusta |
|---|---|---|
| Tiempo de HU a merge | Fechas del PR en GitHub | Tamaño de las HU y cuellos de botella del dueño |
| Hallazgos de Lens por PR (bloqueantes y sugerencias) | Reportes de Lens o etiquetas | Instrucciones de Forge y Nova (reglas nuevas) |
| Fallos que Vera atrapó antes del merge | Reportes de Vera | Gates de CI que faltan |
| Retrabajos (PRs reabiertos o hotfix) | Git | Calidad del brief y de los criterios de aceptación |
| Issues diferidos abiertos al cierre | GitHub | Deuda que pasa al siguiente sprint |

Se guardan en `docs/metrics.md` del proyecto (Atlas lo actualiza al cerrar cada sprint) y se revisan en `/retro`.

## 9. Próximos pasos

1. Acceso al repo fuente del plugin `oficina`, mediante un clon local o con la cuenta de GitHub que tenga acceso.
2. Crear `software-factory-template` (§5.1) a partir del back del portal, ya anonimizado.
3. Hooks del §5.3, que son los de mayor impacto y menor esfuerzo.
4. Comandos `/hu`, `/release`, `/vigilante` y `/revisar-pr-front`, y la ampliación de `/nuevo-proyecto`.
5. Probarlo en un proyecto pequeño antes del siguiente proyecto grande.
6. Retrospectiva del portal al cierre del MVP y actualización de este playbook a v0.2.
