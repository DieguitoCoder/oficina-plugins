#!/usr/bin/env node
// PostToolUse hook (matcher: Bash|PowerShell). After a successful `gh pr create`, applies
// the project's reviewer policy from `.claude/factory.json`:
//   pr.removeReviewers -> auto-requested teams/users are removed from the new PR
//   pr.humanReviewers  -> the human reviewers are requested
//   pr.labels          -> labels added to every PR
// Never fails the tool call: every error is reported as context, exit code is always 0.
// Zero dependencies, Node >= 22. `gh` is injectable (`run`) so tests never call the real one.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const NAME = /^[A-Za-z0-9][A-Za-z0-9_.-]*(\/[A-Za-z0-9][A-Za-z0-9_.-]*)?$/;
const PR_URL = /https:\/\/([A-Za-z0-9.-]+)\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/pull\/(\d+)/g;

export function isPrCreate(command) {
  return typeof command === "string" && /(^|[\s;&|(`"'])gh(\.exe)?\s+(?:-[-\w=./]+\s+)*pr\s+create\b/.test(command);
}

function textOf(resp) {
  if (resp == null) return "";
  if (typeof resp === "string") return resp;
  if (Array.isArray(resp)) return resp.map(textOf).join("\n");
  if (typeof resp === "object") return [resp.stdout, resp.output, resp.text, resp.content, resp.stderr].map(textOf).join("\n");
  return String(resp);
}

/** First PR URL in the output whose host is github.com or $GH_HOST (GitHub Enterprise); others are ignored. */
export function parsePrUrl(output, env = process.env) {
  const hosts = new Set(["github.com"]);
  const gh = String(env.GH_HOST ?? "").trim().toLowerCase();
  if (gh) hosts.add(gh);
  for (const m of String(output).matchAll(PR_URL)) {
    if (hosts.has(m[1].toLowerCase())) return { url: m[0], number: Number(m[2]) };
  }
  return null;
}

export function defaultRun(args) {
  const r = spawnSync("gh", args, { encoding: "utf8", timeout: 30000 });
  return { status: r.status ?? 1, stdout: r.stdout ?? "", stderr: (r.stderr ?? "") || (r.error ? String(r.error.message) : "") };
}

function readConfig(projectDir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(projectDir, ".claude", "factory.json"), "utf8"));
  } catch {
    return null;
  }
}

const clean = (list) => (Array.isArray(list) ? list.filter((n) => typeof n === "string" && NAME.test(n)) : []);

/**
 * @returns {string|null} summary for additionalContext, or null when the hook does not apply.
 */
export function handle(input, { run = defaultRun, projectDir = process.env.CLAUDE_PROJECT_DIR || input?.cwd || process.cwd(), env = process.env } = {}) {
  if (!isPrCreate(input?.tool_input?.command)) return null;
  const resp = input.tool_response;
  if (resp && typeof resp === "object" && (resp.is_error === true || resp.interrupted === true)) return null;
  const pr = parsePrUrl(textOf(resp), env);
  if (!pr) return null; // not created (or output without URL): nothing to do
  const cfg = readConfig(projectDir);
  if (!cfg?.pr) return `PR #${pr.number} creado (${pr.url}). No hay .claude/factory.json con \`pr\`: revisores sin tocar.`;
  const remove = clean(cfg.pr.removeReviewers);
  const add = clean(cfg.pr.humanReviewers);
  const labels = (Array.isArray(cfg.pr.labels) ? cfg.pr.labels : []).filter((l) => typeof l === "string" && l.trim() && l.length <= 50);
  const lines = [];
  const step = (label, args) => {
    let r;
    try {
      r = run(args);
    } catch (e) {
      r = { status: 1, stderr: String(e?.message ?? e) };
    }
    lines.push(r.status === 0 ? `${label}: ok` : `${label}: FALLÓ (${String(r.stderr || r.stdout || "").trim().split("\n")[0].slice(0, 160)})`);
  };
  if (remove.length) step(`quitar revisores ${remove.join(", ")}`, ["pr", "edit", pr.url, "--remove-reviewer", remove.join(",")]);
  if (add.length) step(`asignar revisor ${add.join(", ")}`, ["pr", "edit", pr.url, "--add-reviewer", add.join(",")]);
  if (labels.length) step(`etiquetas ${labels.join(", ")}`, ["pr", "edit", pr.url, "--add-label", labels.join(",")]);
  if (!lines.length) lines.push("factory.json no define revisores ni etiquetas");
  return `PR #${pr.number} creado (${pr.url}). Política de revisores de factory.json:\n- ${lines.join("\n- ")}\nRecuerda: Lens y Vera ya aprobaron; el dueño mergea.`;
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
  let ctx = null;
  try {
    ctx = handle(input);
  } catch (e) {
    ctx = `post-pr-create no pudo aplicar la política de revisores: ${String(e?.message ?? e).slice(0, 160)}`;
  }
  if (ctx) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: ctx } }) + "\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(() => {});
