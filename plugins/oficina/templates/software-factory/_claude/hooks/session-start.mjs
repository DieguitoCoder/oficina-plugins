#!/usr/bin/env node
// SessionStart hook. Emits additionalContext so Claude (re)starts the PR watcher and the
// review loop and lists pending items. It spawns NO background process by itself:
// the watcher is started by Claude with its own tools (e.g. /oficina:vigilante or /loop).
// Zero dependencies, Node >= 22.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/; // same pattern as factory.schema.json (watcher.repos)

export function buildContext(projectDir) {
  let cfg = null;
  try {
    cfg = JSON.parse(fs.readFileSync(path.join(projectDir, ".claude", "factory.json"), "utf8"));
  } catch {
    /* no factory.json: generic reminder */
  }
  const w = cfg?.watcher;
  // factory.json is data on disk: only well-formed owner/name slugs are interpolated into the context.
  const valid = Array.isArray(w?.repos) ? w.repos.filter((r) => typeof r === "string" && REPO.test(r)) : [];
  const repos = valid.length ? valid.join(", ") : "los repos de `factory.json` (`repos`)";
  const every = Number.isInteger(w?.intervalMinutes) && w.intervalMinutes >= 1 && w.intervalMinutes <= 240 ? w.intervalMinutes : 10;
  const pend = fs.existsSync(path.join(projectDir, "docs", "kit", "14-registro-de-pendientes.md"));
  return [
    "Software Factory: al iniciar la sesión, antes de empezar trabajo nuevo:",
    `1. (Re)lanza el vigilante de PRs de ${repos} cada ${every} min (los vigilantes mueren al cerrar la sesión o reiniciar el equipo). Si ya hay uno vivo en esta sesión, no dupliques.`,
    "2. Retoma el bucle de revisión: PRs abiertos esperando Lens, Vera o el dueño, y comentarios nuevos.",
    pend ? "3. Lista los pendientes abiertos de `docs/kit/14-registro-de-pendientes.md` y las HU en curso." : "3. Lista las HU y los pendientes en curso.",
    "Recuerda: sin push, merge ni acciones sobre infraestructura real sin aprobación explícita del dueño; lo no verificado bloquea.",
  ].join("\n");
}

async function main() {
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  let cwd;
  try {
    cwd = JSON.parse(raw)?.cwd;
  } catch {
    /* ignore */
  }
  const dir = process.env.CLAUDE_PROJECT_DIR || cwd || process.cwd();
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: buildContext(dir) } }) + "\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(() => {});
