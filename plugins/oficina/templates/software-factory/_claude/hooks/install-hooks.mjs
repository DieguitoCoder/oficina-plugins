#!/usr/bin/env node
// Installer for the Software Factory hooks. Run it FROM THE TEMPLATE (it is not copied into the project):
//   node <template>/_claude/hooks/install-hooks.mjs --project <dir> [--dry-run] [--force] [--smoke-only]
// What it does:
//   1. copies the hooks that settings.hooks.json references into <project>/.claude/hooks/
//   2. deep-merges the snippet's `hooks` into <project>/.claude/settings.json: per event, our entries are
//      appended, existing entries and every other key are kept, and a hook whose `command` already exists
//      is skipped (idempotent: running it twice changes nothing)
//   3. SMOKE TEST (mandatory): pipes a fake `git push` PreToolUse payload (and a fake write to
//      .claude/settings.json) through the exact configured commands, using the shell Claude Code uses
//      (Git Bash on Windows), and requires "permissionDecision":"ask". If it does not, the guards are inert.
// Exit codes: 0 ok, 1 smoke test failed (guards inert), 2 usage or I/O error.
// Zero dependencies, Node >= 22.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const HOOK_REF = /\.claude\/hooks\/([A-Za-z0-9_.-]+\.mjs)/g;

const PROBES = [
  { tool: "Bash", input: { command: "git push" } },
  { tool: "Write", input: { file_path: ".claude/settings.json", content: "{}" } },
];

const isObj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

/** Commands of every hook of an entry. */
const commandsOf = (entry) => (Array.isArray(entry?.hooks) ? entry.hooks.map((h) => h?.command).filter((c) => typeof c === "string") : []);

/**
 * Merges `snippet.hooks` into `existing` (a parsed settings.json or {}). Pure: returns a new object.
 * @returns {{settings: object, added: {event: string, matcher: string|undefined, command: string}[], skipped: {event: string, command: string}[]}}
 */
export function mergeHooks(existing, snippet) {
  if (!isObj(existing)) throw new Error("settings.json must be a JSON object");
  if (!isObj(snippet?.hooks)) throw new Error("snippet has no `hooks` object");
  const settings = structuredClone(existing);
  if (settings.hooks !== undefined && !isObj(settings.hooks)) throw new Error("settings.json `hooks` must be an object");
  const added = [];
  const skipped = [];
  for (const [event, entries] of Object.entries(snippet.hooks)) {
    settings.hooks ??= {};
    if (settings.hooks[event] !== undefined && !Array.isArray(settings.hooks[event])) throw new Error(`settings.json hooks.${event} must be an array`);
    const target = (settings.hooks[event] ??= []);
    const have = new Set(target.flatMap(commandsOf));
    for (const entry of entries) {
      const fresh = (entry.hooks ?? []).filter((h) => {
        if (typeof h?.command === "string" && have.has(h.command)) {
          skipped.push({ event, command: h.command });
          return false;
        }
        return true;
      });
      if (!fresh.length) continue;
      target.push({ ...entry, hooks: fresh });
      for (const h of fresh) {
        have.add(h.command);
        added.push({ event, matcher: entry.matcher, command: h.command });
      }
    }
    if (target.length === 0) delete settings.hooks[event];
  }
  return { settings, added, skipped };
}

/** The shell Claude Code runs hook commands with: Git Bash on Windows, bash elsewhere. Null when not found. */
export function findShell(env = process.env) {
  if (process.platform === "win32") {
    const roots = [env.ProgramFiles, env["ProgramFiles(x86)"], env.LOCALAPPDATA && path.join(env.LOCALAPPDATA, "Programs")].filter(Boolean);
    const candidates = [env.CLAUDE_CODE_GIT_BASH_PATH, ...roots.flatMap((r) => [path.join(r, "Git", "bin", "bash.exe"), path.join(r, "Git", "usr", "bin", "bash.exe")])];
    return candidates.find((c) => c && fs.existsSync(c)) ?? null;
  }
  return ["/bin/bash", "/usr/bin/bash", "/usr/local/bin/bash"].find((c) => fs.existsSync(c)) ?? "bash";
}

const matches = (matcher, tool) => {
  if (matcher === undefined || matcher === "" || matcher === "*") return true;
  try {
    return new RegExp(`^(?:${matcher})$`).test(tool);
  } catch {
    return false;
  }
};

/**
 * Pipes fake PreToolUse payloads through the exact commands configured in `settings` and requires "ask".
 * @returns {{ok: boolean, shell: string|null, probes: {tool: string, ok: boolean, detail: string}[]}}
 */
export function smokeTest(settings, projectDir, { shell = findShell() } = {}) {
  if (!shell) return { ok: false, shell: null, probes: [{ tool: "-", ok: false, detail: "Git Bash (bash) not found: Claude Code cannot run these hook commands, so the guards are inert. Install Git for Windows." }] };
  const probes = PROBES.map((p) => {
    const cmds = (settings?.hooks?.PreToolUse ?? []).filter((e) => matches(e.matcher, p.tool)).flatMap(commandsOf);
    if (!cmds.length) return { tool: p.tool, ok: false, detail: "no PreToolUse hook is configured for this tool" };
    const payload = JSON.stringify({ hook_event_name: "PreToolUse", tool_name: p.tool, tool_input: p.input, cwd: projectDir });
    let last = "no output";
    for (const cmd of cmds) {
      const r = spawnSync(shell, ["-c", cmd], { input: payload, encoding: "utf8", timeout: 20000, env: { ...process.env, CLAUDE_PROJECT_DIR: projectDir } });
      let decision = null;
      try {
        decision = JSON.parse(r.stdout || "null")?.hookSpecificOutput?.permissionDecision ?? null;
      } catch {
        /* not JSON */
      }
      if (decision === "ask" || decision === "deny") return { tool: p.tool, ok: true, detail: `"${decision}"` };
      last = `exit ${r.status}, stdout ${JSON.stringify((r.stdout || "").slice(0, 120))}, stderr ${JSON.stringify((r.stderr || "").slice(0, 160))}`;
    }
    return { tool: p.tool, ok: false, detail: `expected permissionDecision "ask" but got: ${last}` };
  });
  return { ok: probes.every((p) => p.ok), shell, probes };
}

const BOM = "\uFEFF";

/** Parses a JSON file, tolerating a UTF-8 BOM (Windows editors add one). `bom` tells whether it had one. */
function readJson(file, fallback) {
  if (!fs.existsSync(file)) return { value: fallback, bom: false };
  const text = fs.readFileSync(file, "utf8");
  const bom = text.startsWith(BOM);
  return { value: JSON.parse(bom ? text.slice(1) : text), bom };
}

/**
 * Full install. Returns a report; throws on I/O or JSON errors.
 * @param {{project: string, snippet?: string, dryRun?: boolean, force?: boolean, smokeOnly?: boolean, shell?: string|null}} o
 */
export function install({ project, snippet = path.join(HERE, "..", "..", "settings.hooks.json"), dryRun = false, force = false, smokeOnly = false, shell }) {
  const projectDir = path.resolve(project);
  const settingsFile = path.join(projectDir, ".claude", "settings.json");
  const hooksDir = path.join(projectDir, ".claude", "hooks");
  const snip = readJson(snippet, null).value;
  if (!snip) throw new Error(`snippet not found: ${snippet}`);
  const { value: existing, bom } = readJson(settingsFile, {});
  const { settings, added, skipped } = mergeHooks(existing, snip);
  const names = [...new Set([...JSON.stringify(snip).matchAll(HOOK_REF)].map((m) => m[1]))];
  const copies = names.map((n) => {
    const from = path.join(HERE, n);
    const to = path.join(hooksDir, n);
    if (!fs.existsSync(from)) throw new Error(`hook referenced by the snippet is missing: ${from}`);
    const src = fs.readFileSync(from, "utf8");
    const state = !fs.existsSync(to) ? "new" : fs.readFileSync(to, "utf8") === src ? "same" : force ? "updated" : "differs";
    return { name: n, from, to, state };
  });
  const changed = JSON.stringify(settings) !== JSON.stringify(existing);
  const report = { projectDir, dryRun, added, skipped, copies, settingsChanged: changed, smoke: null };
  if (dryRun) return report;
  if (!smokeOnly) {
    fs.mkdirSync(hooksDir, { recursive: true });
    for (const c of copies) if (c.state === "new" || c.state === "updated") fs.copyFileSync(c.from, c.to);
    if (changed) {
      fs.mkdirSync(path.dirname(settingsFile), { recursive: true });
      fs.writeFileSync(settingsFile, (bom ? BOM : "") + JSON.stringify(settings, null, 2) + "\n"); // keep the file's BOM state
    }
  }
  report.smoke = smokeTest(smokeOnly ? existing : settings, projectDir, shell === undefined ? undefined : { shell });
  return report;
}

function main(argv) {
  const opts = { project: "", dryRun: false, force: false, smokeOnly: false, snippet: undefined };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--project") opts.project = argv[++i] ?? "";
    else if (a === "--snippet") opts.snippet = argv[++i];
    else if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--force") opts.force = true;
    else if (a === "--smoke-only") opts.smokeOnly = true;
    else if (a === "--help" || a === "-h") {
      console.log("usage: install-hooks.mjs --project <dir> [--snippet <settings.hooks.json>] [--dry-run] [--force] [--smoke-only]");
      return 0;
    } else {
      console.error(`unknown argument: ${a}`);
      return 2;
    }
  }
  if (!opts.project) {
    console.error("--project <dir> is required");
    return 2;
  }
  let r;
  try {
    r = install(opts);
  } catch (e) {
    console.error(`install-hooks: ${e.message}`);
    return 2;
  }
  const rel = (p) => path.relative(r.projectDir, p) || ".";
  for (const c of r.copies) console.log(`hook ${rel(c.to)}: ${c.state}${c.state === "differs" ? " (kept the project's copy; use --force to overwrite)" : ""}`);
  for (const a of r.added) console.log(`settings ${a.event}${a.matcher ? ` [${a.matcher}]` : ""}: ${r.dryRun ? "would add" : "added"} ${a.command}`);
  for (const s of r.skipped) console.log(`settings ${s.event}: already present ${s.command}`);
  if (r.dryRun) {
    console.log("dry run: nothing was written and the smoke test was not run.");
    return 0;
  }
  console.log(`smoke test (${r.smoke.shell ?? "no shell"}):`);
  for (const p of r.smoke.probes) console.log(`  ${p.ok ? "ok  " : "FAIL"} ${p.tool}: ${p.detail}`);
  if (!r.smoke.ok) {
    console.error("SMOKE TEST FAILED: the guards are INERT. Tell the owner; do not continue as if the project were protected.");
    return 1;
  }
  console.log("SMOKE TEST PASSED: the guards answer \"ask\".");
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2));
