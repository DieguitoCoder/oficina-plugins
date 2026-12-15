#!/usr/bin/env node
// PreToolUse hook (matcher: Edit|Write|MultiEdit|NotebookEdit).
// Asks before an agent edits the factory's own guard rails (anything under `.claude/`:
// settings, hooks, factory.json) or a `.env*` file (except `.env.example`), so guards
// cannot be disabled silently. Zero dependencies, Node >= 22.
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Per-user scratch areas of Claude Code itself; editing them is not editing project policy.
const USER_AREAS = ["projects", "plans", "todos", "tasks"];

function norm(p) {
  return p.replace(/\\/g, "/").replace(/\/+/g, "/");
}

/** @returns {{decision:"ask", reason:string} | null} */
export function evaluate(input, { home = os.homedir() } = {}) {
  const ti = input?.tool_input ?? {};
  const target = ti.file_path ?? ti.notebook_path ?? ti.path;
  if (typeof target !== "string" || !target) return null;
  const abs = norm(path.resolve(input.cwd || process.cwd(), target));
  const cmp = (s) => (process.platform === "win32" ? s.toLowerCase() : s);
  const segments = abs.split("/");
  const base = segments[segments.length - 1];
  if (/^\.env(\..+)?$/i.test(base) && base.toLowerCase() !== ".env.example") {
    return { decision: "ask", reason: `Editar \`${base}\`: los archivos .env* contienen secretos. Confirma con el dueño que es intencional.` };
  }
  const dirs = segments.slice(0, -1).map(cmp);
  if (dirs.some((d, i) => d === ".github" && dirs[i + 1] === "workflows")) {
    return { decision: "ask", reason: "Editar `.github/workflows/` cambia el CI y los gates del repositorio. Confirma con el dueño el cambio exacto." };
  }
  if (dirs.some((d, i) => d === ".git" && dirs[i + 1] === "hooks")) {
    return { decision: "ask", reason: "Editar `.git/hooks/` cambia lo que git ejecuta en cada commit o push. Confirma con el dueño el cambio exacto." };
  }
  if (["codeowners", ".gitleaksignore"].includes(base.toLowerCase())) {
    return { decision: "ask", reason: `Editar \`${base}\` cambia quién revisa o qué detecta el escáner de secretos. Confirma con el dueño el cambio exacto.` };
  }
  if (dirs.includes(".claude")) {
    const userArea = USER_AREAS.some((a) => cmp(abs).startsWith(cmp(`${norm(home)}/.claude/${a}/`)));
    if (!userArea) {
      return {
        decision: "ask",
        reason: "Editar `.claude/` (settings, hooks o factory.json) cambia las reglas que protegen el proyecto. Confirma con el dueño el cambio exacto.",
      };
    }
  }
  return null;
}

async function main() {
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    return;
  }
  const d = evaluate(input);
  if (d) {
    process.stdout.write(
      JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", permissionDecision: d.decision, permissionDecisionReason: d.reason } }) + "\n",
    );
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(() => {});
