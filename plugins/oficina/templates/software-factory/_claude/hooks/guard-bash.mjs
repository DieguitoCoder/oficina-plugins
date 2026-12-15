#!/usr/bin/env node
// PreToolUse hook (matcher: Bash|PowerShell). Software Factory guard.
// Reads the hook JSON from stdin and answers with a permission decision:
//   deny  -> commits/adds of .env* files (except .env.example), copying/moving/redirecting a .env*
//            file in the same chain that stages files, hook bypasses (--no-verify and its
//            abbreviations, core.hooksPath, HUSKY=0, SKIP=..., GIT_CONFIG_*)
//   ask   -> irreversible or outward-facing commands (push, merge, PR/issue writes, release,
//            terraform, cloud and deploy CLIs, remote DB clients, mutating HTTP calls, ...),
//            writes to the project's policy files (.claude/, CI workflows, git hooks, CODEOWNERS,
//            .gitleaksignore) and indirect execution that cannot be analysed (eval, shell reading
//            stdin, variable command words, interpreter one-liners that spawn processes)
//   (nothing, exit 0) -> everything else.
// Best effort, not a sandbox: owner approval and branch protection are the real controls.
// Zero dependencies, Node >= 22, Windows/macOS/Linux. Fails open on unparseable input
// (the harness always sends valid JSON) but never throws.
import { fileURLToPath } from "node:url";
import path from "node:path";

const SAFE_ENV_FILE = ".env.example";
const SHELLS = new Set(["bash", "sh", "zsh", "dash", "ksh", "pwsh", "powershell", "cmd"]);
const POWERSHELLS = new Set(["pwsh", "powershell"]);
const EVALS = new Set(["iex", "invoke-expression"]);
const KEYWORDS = new Set(["if", "then", "else", "elif", "do", "while", "until", "!", "{", "}", "&", "call"]);
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]", "0.0.0.0"]);
const DB_CLIENTS = new Set(["psql", "pg_dump", "pg_restore", "pg_dumpall", "mysql", "mysqldump", "mongosh", "mongo", "mongodump", "mongorestore", "redis-cli", "sqlcmd", "usql"]);

// Programs that run another program: their options (and the values of the value-taking ones) are skipped.
const OPT_PREFIX = {
  sudo: { v: ["-u", "-g", "-h", "-p", "-C", "-D", "-R", "-r", "-t", "-U", "-T", "--user", "--group", "--host", "--prompt", "--chdir"] },
  doas: { v: ["-u", "-C"] },
  env: { v: ["-u", "-C", "-S", "--unset", "--chdir", "--split-string"], str: ["-S", "--split-string"] },
  nice: { v: ["-n", "--adjustment"] },
  ionice: { v: ["-c", "-n", "-p", "-P", "-u"] },
  nohup: {},
  time: { v: ["-f", "-o", "--format", "--output"] },
  command: {},
  builtin: {},
  exec: { v: ["-a"] },
  setsid: {},
  stdbuf: { v: ["-i", "-o", "-e"] },
  timeout: { v: ["-s", "-k", "--signal", "--kill-after"], pos: 1 },
  xargs: { v: ["-n", "-I", "-L", "-P", "-s", "-d", "-E", "-a", "-J", "-R", "-S", "--max-args", "--replace", "--max-lines", "--max-procs", "--delimiter", "--arg-file", "--max-chars"] },
  npx: { v: ["-p", "--package", "-c", "--call"], str: ["-c", "--call"] },
  pnpx: { v: ["-p", "--package", "-c", "--call"], str: ["-c", "--call"] },
  bunx: { v: ["-p", "--package"] },
  wsl: { v: ["-d", "--distribution", "-u", "--user", "--cd", "--distribution-id"] }, // -e/--exec/-- only introduce the command
  watch: { v: ["-n", "--interval"] },
  parallel: { v: ["-j", "-n", "-N", "-S", "-a", "-L", "-P", "--jobs", "--max-args", "--sshlogin", "--arg-file", "--max-procs"] },
  busybox: {},
};
const SUB_RUNNERS = { npm: ["exec", "x"], pnpm: ["exec", "dlx", "x"], yarn: ["exec", "dlx"], bun: ["x"] };
const RUNNER_SPEC = { v: ["-p", "--package", "-c", "--call"], str: ["-c", "--call"] };

// Project policy: files that define the guard rails themselves. Matched on lower-cased, `/`-normalised words.
const POLICY = [
  /(^|[^\w.-])\.claude\/(hooks(\/|$)|settings[^/]*\.json|factory[^/]*\.json)/,
  /(^|[^\w.-])\.claude\/?($|['")\]}])/,
  /(^|[^\w.-])\.github\/workflows(\/|$)/,
  /(^|[^\w.-])\.git\/hooks(\/|$)/,
  /(^|[/=])codeowners$/,
  /(^|[/=])\.gitleaksignore$/,
];
const READ_ONLY = new Set([
  "cat", "type", "ls", "dir", "grep", "egrep", "fgrep", "rg", "head", "tail", "less", "more", "wc", "diff", "cmp", "stat", "file", "jq", "echo", "printf",
  "get-content", "gc", "select-string", "sls", "get-childitem", "gci", "get-item", "gi", "test-path", "measure-object", "get-filehash", "write-output", "write-host",
  "tree", "bat", "yamllint", "actionlint", "shellcheck", "realpath", "readlink", "cut", "nl", "du", "cd", "pushd", "popd", "pwd", "set-location", "sl", "basename", "dirname",
]);
const READ_ONLY_GIT = new Set(["status", "diff", "log", "show", "ls-files", "blame", "rev-parse", "describe", "shortlog", "grep", "cat-file"]);
// Code (node -e, python -c, ...) that can launch other programs.
const INDIRECT_CODE = /git\s+push|gh\s+pr\s+merge|terraform|exec|spawn|system|popen|child_process|subprocess/i;

const ask = (reason) => ({ decision: "ask", reason });
const deny = (reason) => ({ decision: "deny", reason });

/** deny beats ask beats nothing. */
function merge(a, b) {
  if (!a) return b;
  if (!b) return a;
  if (a.decision === "deny") return a;
  if (b.decision === "deny") return b;
  return a;
}

const SHELL_LINE = /(^|[\s;&|(`"'])(bash|sh|zsh|dash|ksh|pwsh|powershell|cmd)(\.exe)?(?=\s|$)/i;
const INTERP_LINE = /(^|[\s;&|(`"'])(node|nodejs|python[\d.]*|py|ruby|perl|php|deno|bun)(\.exe)?(?=\s|$)/i;
const HEREDOC = /<<-?[ \t]*(['"]?)([A-Za-z_]\w*)\1([^\n]*)\n([\s\S]*?)\n[ \t]*\2[ \t]*(?=\n|$)/g;

/**
 * Heredoc bodies are data (commit messages, cat) unless the line that opens them runs a shell,
 * in which case the body IS the script and is kept for analysis. Bodies fed to interpreters are
 * returned in `interp` so the caller can look for process-spawning code.
 */
function extractHeredocs(src) {
  const interp = [];
  const text = src.replace(HEREDOC, (_all, _q, delim, rest, body, offset) => {
    const line = `${src.slice(src.lastIndexOf("\n", offset - 1) + 1, offset)} ${rest}`;
    if (SHELL_LINE.test(line)) return `<<${delim}${rest}\n${body}\n${delim}`;
    if (INTERP_LINE.test(line)) interp.push(body);
    return `<<${delim}${rest}\n${delim}`;
  });
  return { text, interp };
}

/** Index of the parenthesis closing the one opened right before `from` (or -1). */
function matchParen(s, from) {
  let depth = 1;
  for (let i = from; i < s.length; i++) {
    if (s[i] === "(") depth++;
    else if (s[i] === ")" && --depth === 0) return i;
  }
  return -1;
}

/**
 * Quote-aware split of a command line into segments of words.
 * Separators outside quotes: && || ; | & newline ( ) and (bash) backticks.
 * Substitutions inside double quotes ($(..), backticks) are returned in `nested`.
 */
export function tokenize(input, shell = "bash") {
  const { text: src, interp } = extractHeredocs(input);
  const segments = [];
  const nested = [];
  let words = [];
  let cur = "";
  let has = false;
  const endWord = () => {
    if (has) words.push(cur);
    cur = "";
    has = false;
  };
  const endSeg = () => {
    endWord();
    if (words.length) segments.push(words);
    words = [];
  };
  const esc = shell === "powershell" ? "`" : "\\";
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (c === "'") {
      has = true;
      const j = src.indexOf("'", i + 1);
      const end = j < 0 ? src.length : j;
      cur += src.slice(i + 1, end);
      i = end;
    } else if (c === '"') {
      has = true;
      let j = i + 1;
      for (; j < src.length && src[j] !== '"'; j++) {
        const d = src[j];
        if (d === esc && j + 1 < src.length) {
          cur += src[j + 1];
          j++;
        } else if (d === "$" && src[j + 1] === "(") {
          const close = matchParen(src, j + 2);
          const stop = close < 0 ? src.length : close;
          nested.push(src.slice(j + 2, stop));
          cur += src.slice(j, stop + 1);
          j = stop;
        } else if (d === "`" && shell !== "powershell") {
          const close = src.indexOf("`", j + 1);
          const stop = close < 0 ? src.length : close;
          nested.push(src.slice(j + 1, stop));
          cur += src.slice(j, stop + 1);
          j = stop;
        } else cur += d;
      }
      i = j;
    } else if (c === esc && i + 1 < src.length && (shell !== "powershell" || /[\s"'`$]/.test(src[i + 1]))) {
      const n = src[i + 1];
      if (n === "\n" || n === "\r") {
        endWord();
        if (n === "\r" && src[i + 2] === "\n") i++;
      } else {
        has = true;
        cur += n;
      }
      i++;
    } else if (c === "`" && shell !== "powershell") {
      endSeg();
    } else if (c === "\n" || c === "\r" || c === ";" || c === "(" || c === ")") {
      endSeg();
    } else if (c === "&" || c === "|") {
      if (src[i + 1] === c) i++;
      else if (c === "&" && (src[i - 1] === ">" || src[i + 1] === ">")) {
        cur += c; // 2>&1, &>file
        has = true;
        continue;
      }
      endSeg();
    } else if (c === " " || c === "\t") {
      endWord();
    } else if (c === "$" && src[i + 1] === "(") {
      endSeg(); // unquoted $( ... ): commands inside are scanned as ordinary segments
      i++;
    } else {
      has = true;
      cur += c;
    }
  }
  endSeg();
  return { segments, nested, interp };
}

/** Lower-cased path with `/`, `//`, `/./` and `a/..` collapsed (so `.claude//./hooks` equals `.claude/hooks`). */
function norm(s) {
  let n = s.replace(/\\/g, "/").toLowerCase();
  for (let k = 0; k < 8; k++) {
    const m = n.replace(/\/{2,}/g, "/").replace(/\/\.(?=\/|$)/g, "").replace(/(^|\/)(?!\.\.(\/|$))[^/]+\/\.\.(?=\/|$)/g, "$1");
    if (m === n) break;
    n = m;
  }
  return n;
}
const baseName = (w) => path.basename(w.replace(/\\/g, "/")).toLowerCase().replace(/\.(exe|cmd|bat|ps1)$/, "");
/** Program name: base name without extension and without an `@version` suffix (`vercel@latest`). */
const progName = (w) => baseName(w).replace(/(?<=.)@[^@/]*$/, "");
const isEnvFile = (w) => {
  const b = path.basename(w.replace(/\\/g, "/")).toLowerCase();
  return /^\.env(\..+)?$/.test(b) && b !== SAFE_ENV_FILE;
};
const isLocalHost = (h) => LOCAL_HOSTS.has(h.toLowerCase().replace(/^\[|\]$/g, "")) || h.toLowerCase() === "[::1]";
const POLICY_SAMPLES = [
  ".claude", ".claude/hooks", ".claude/hooks/guard-bash.mjs", ".claude/settings.json", ".claude/settings.local.json", ".claude/factory.json",
  ".github/workflows", ".github/workflows/ci.yml", ".git/hooks", ".git/hooks/pre-commit", "codeowners", ".github/codeowners", ".gitleaksignore",
];
/** Can this glob (`.cl*`, `.claude/h*`, `.git/*`) expand to a policy path? Needs at least one literal letter or digit. */
function globHitsPolicy(n) {
  const g = n.replace(/^(\.\/)+/, "");
  if (!/[*?]/.test(g) || !/[a-z0-9]/.test(g.replace(/\[[^\]]*\]/g, ""))) return false;
  let body = "";
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (c === "*") body += "[^/]*";
    else if (c === "?") body += "[^/]";
    else if (c === "[" && g.indexOf("]", i + 2) > 0) {
      const j = g.indexOf("]", i + 2);
      body += `[${g.slice(i + 1, j).replace(/^!/, "^").replace(/\\/g, "\\\\")}]`;
      i = j;
    } else body += c.replace(/[.+^${}()|\\\]\[]/g, "\\$&");
  }
  try {
    const re = new RegExp(`^${body}$`);
    return POLICY_SAMPLES.some((x) => re.test(x));
  } catch {
    return false;
  }
}
const isPolicy = (s) => {
  const n = norm(s);
  return POLICY.some((re) => re.test(n)) || globHitsPolicy(n);
};
const isVariable = (w) => /^\$\{?[A-Za-z_]\w*\}?$/.test(w) || /^%\w+%$/.test(w);
const hasVar = (w) => /\$|%\w+%/.test(w);

/** Skips options (and values of the value-taking ones) of a prefix program starting at `i`. */
function skipOpts(words, i, spec, extra) {
  while (i < words.length) {
    const x = words[i];
    if (x === "--") {
      i++;
      break;
    }
    if (!x.startsWith("-") || x === "-") break;
    if (spec.v?.includes(x)) {
      if (spec.str?.includes(x) && words[i + 1] !== undefined) extra.push(words[i + 1]);
      i += 2;
      continue;
    }
    const eq = /^--(split-string|call)=(.*)$/.exec(x);
    if (eq) extra.push(eq[2]);
    i++;
  }
  for (let n = 0; n < (spec.pos ?? 0) && i < words.length && !words[i].startsWith("-"); n++) i++;
  return i;
}

/**
 * Peels env assignments, shell keywords and prefix programs (sudo, env, nice, xargs, npx, npm exec, ...)
 * with their options until the real program. `extra` holds command strings carried by prefix options
 * (env -S, npx -c) that must be analysed on their own.
 */
function unwrap(words) {
  let i = 0;
  const assigns = [];
  const extra = [];
  for (let guard = 0; guard < 16 && i < words.length; guard++) {
    const word = words[i];
    if (/^[A-Za-z_]\w*=/.test(word)) {
      assigns.push(word);
      i++;
      continue;
    }
    if (KEYWORDS.has(word.toLowerCase())) {
      i++;
      continue;
    }
    const key = baseName(word);
    if (Object.hasOwn(OPT_PREFIX, key)) {
      i = skipOpts(words, i + 1, OPT_PREFIX[key], extra);
      if (key === "parallel" && words[i] === ":::") {
        extra.push(...words.slice(i + 1)); // `parallel ::: 'git push'`: the arguments are the commands
        i = words.length;
      }
      continue;
    }
    if (Object.hasOwn(SUB_RUNNERS, key) && SUB_RUNNERS[key].includes((words[i + 1] ?? "").toLowerCase())) {
      i = skipOpts(words, i + 2, RUNNER_SPEC, extra);
      continue;
    }
    break;
  }
  return { w: words.slice(i), assigns, extra };
}

/** First non-option word after `git` global options, the rest of the words and the `-c k=v` globals. */
function gitSub(words) {
  let i = 1;
  const globals = [];
  while (i < words.length) {
    const w = words[i];
    if (w === "-c") {
      globals.push(words[i + 1] ?? "");
      i += 2;
    } else if (w === "-C" || w === "--git-dir" || w === "--work-tree" || w === "--namespace" || w === "--exec-path") i += 2;
    else if (w.startsWith("--config-env=")) {
      globals.push(w.slice(13));
      i += 1;
    } else if (w.startsWith("-")) i += 1;
    else break;
  }
  return { sub: (words[i] ?? "").toLowerCase(), rest: words.slice(i + 1), globals };
}

const VALUE_OPTS = new Set(["-m", "--message", "-F", "--file", "-C", "-c", "--author", "--date", "--reuse-message", "--reedit-message", "--pathspec-from-file", "-t", "--template"]);

/** `rest` without the values of message-like options (their text is not an argument). */
function withoutValues(rest) {
  const out = [];
  let skip = false;
  for (const w of rest) {
    if (skip) {
      skip = false;
      continue;
    }
    if (VALUE_OPTS.has(w)) {
      skip = true;
      continue;
    }
    out.push(w);
  }
  return out;
}

/** Words of `rest` that look like paths: skips options and the values of message-like options. */
const pathWords = (rest) => withoutValues(rest).filter((w) => !w.startsWith("-"));

/** True for `-n` or a cluster of short flags where `n` comes before any value-taking flag (`-an`, `-nm`; not `-uno`, `-mn`). */
function shortNoVerify(w) {
  if (!/^-[A-Za-z]+$/.test(w)) return false;
  for (const ch of w.slice(1)) {
    if (ch === "n") return true;
    if ("mCcFtuS".includes(ch)) return false;
  }
  return false;
}
/** True for a cluster of short flags that contains `ch` before any value-taking flag (`-a`, `-am`; not `-ma`). */
function shortFlag(w, ch) {
  if (!/^-[A-Za-z]+$/.test(w)) return false;
  for (const c of w.slice(1)) {
    if (c === ch) return true;
    if ("mCcFtuS".includes(c)) return false;
  }
  return false;
}
/** `--no-verify` or any unambiguous abbreviation (`--no-v`, `--no-verif`). */
const longNoVerify = (w) => {
  const name = w.split("=")[0];
  return name.length >= 6 && "--no-verify".startsWith(name);
};

/** Can this glob match `.env` / `.env.local`? (looks at the last path component only) */
function globHitsEnv(word) {
  const last = word.replace(/\\/g, "/").split("/").pop() ?? "";
  if (!/[*?[]/.test(last)) return false;
  try {
    const re = new RegExp("^" + last.replace(/[.+^${}()|\\]/g, "\\$&").replace(/\*+/g, ".*").replace(/\?/g, ".") + "$");
    return re.test(".env") || re.test(".env.local");
  } catch {
    return true;
  }
}
const BROAD_ADD = new Set([".", "./", "*", "-A", "--all", ":/", ":(top)", ":/*", ":/."]);
const RISKY_CONFIG = /^(core\.hookspath|core\.sshcommand|core\.editor|core\.pager|core\.fsmonitor|alias\.|credential\.|url\..*\.insteadof|include(if)?\.path)/i;
const HOOK_SKIP_ENV = /^(HUSKY=0|HUSKY_SKIP_HOOKS=|SKIP=|LEFTHOOK=0|LEFTHOOK_EXCLUDE=|GIT_CONFIG_(COUNT|KEY_\d+|VALUE_\d+|PARAMETERS)=)/i;
const PUSH_LIKE = new Set(["push", "send-pack", "http-push", "remote-https", "remote-http", "remote-ftp", "remote-ftps"]);
const COMMIT_LIKE = new Set(["commit", "push", "merge", "rebase", "cherry-pick", "am", "revert", "pull"]);

function checkGit(words, assigns) {
  const { sub, rest, globals } = gitSub(words);
  const args = withoutValues(rest);
  if (sub.includes("$") || sub.includes("`")) return ask("git con un subcomando que viene de una variable: no puedo analizarlo. Confirma el comando exacto con el dueño.");
  if (args.some((w) => w.startsWith("--no-v") && longNoVerify(w)) || (sub === "commit" && args.some(shortNoVerify))) {
    return deny("`--no-verify` está prohibido: salta los hooks y los gates de calidad. Corrige la causa del fallo en lugar de saltarlo.");
  }
  if (globals.some((g) => /^core\.hookspath=/i.test(g))) return deny("`-c core.hooksPath` desactiva los hooks de git: equivale a --no-verify y está prohibido.");
  if ((COMMIT_LIKE.has(sub) || PUSH_LIKE.has(sub)) && assigns.some((a) => HOOK_SKIP_ENV.test(a))) {
    return deny("`HUSKY=0` / `SKIP=` / `GIT_CONFIG_*` desactivan los hooks de git: equivale a --no-verify y está prohibido.");
  }
  const riskyGlobal = globals.find((g) => RISKY_CONFIG.test(g));
  if (riskyGlobal) return ask(`git -c ${riskyGlobal.split("=")[0]}: cambia alias, hooks o ejecutables de git para esta orden. Confirma con el dueño.`);
  switch (sub) {
    case "add":
    case "stage":
    case "commit": {
      const bad = pathWords(rest).find(isEnvFile);
      if (bad) return deny(`No se puede ${sub === "commit" ? "commitear" : "añadir"} \`${bad}\`: los archivos .env* contienen secretos y nunca se versionan (solo .env.example).`);
      if (sub !== "commit") {
        const broad = args.find((w) => BROAD_ADD.has(w) || globHitsEnv(w));
        if (broad) return ask(`git add \`${broad}\`: puede incluir .env* si no está en .gitignore. Añade los archivos por nombre o confirma con el dueño.`);
      } else {
        const all = args.find((w) => w === "--all" || shortFlag(w, "a"));
        if (all) return ask(`git commit \`${all}\`: puede incluir .env* si no está en .gitignore. Añade los archivos por nombre o confirma con el dueño.`);
      }
      return null;
    }
    case "mv": {
      const last = pathWords(rest).pop();
      return last && isEnvFile(last) ? deny(`No se puede mover algo a \`${last}\`: los archivos .env* contienen secretos y nunca se versionan.`) : null;
    }
    case "update-index": {
      if (!args.some((w) => w === "--add" || w === "--cacheinfo" || w === "--index-info")) return null;
      const bad = pathWords(rest).find(isEnvFile);
      return bad ? deny(`No se puede indexar \`${bad}\`: los archivos .env* nunca se versionan.`) : ask("git update-index --add mete archivos al índice saltando la lógica normal. Confirma con el dueño.");
    }
    case "push":
    case "send-pack":
    case "http-push":
    case "remote-https":
    case "remote-http":
    case "remote-ftp":
    case "remote-ftps":
      return ask(
        rest.some((w) => w === "--force" || w === "-f" || w.startsWith("--force-with-lease") || w === "--mirror" || /^\+/.test(w))
          ? `git ${sub} FORZADO: reescribe historia remota. Confirma el comando exacto con el dueño.`
          : `git ${sub}: publica commits fuera de tu máquina (igual que git push). Solo con Lens y Vera en verde y el comando exacto aprobado por el dueño.`,
      );
    case "tag": {
      const listing = rest.some((w) => ["-l", "--list", "-v", "--verify", "--contains", "--points-at", "--merged", "--no-merged"].includes(w));
      const positional = rest.filter((w) => !w.startsWith("-"));
      if (listing || positional.length === 0) return null;
      return ask("git tag (crear/borrar): los tags disparan releases. Confirma el comando exacto con el dueño.");
    }
    case "reset":
      return rest.includes("--hard") ? ask("git reset --hard descarta cambios sin commitear de forma irreversible. Confirma con el dueño.") : null;
    case "clean":
      return rest.some((w) => w === "-n" || w === "--dry-run") ? null : ask("git clean borra archivos sin seguimiento de forma irreversible. Prueba antes con --dry-run y confirma con el dueño.");
    case "checkout":
      return args.some((w) => [".", ":/", "*", "-f", "--force"].includes(w))
        ? ask("git checkout sobre todo el árbol (o forzado) descarta cambios sin commitear de forma irreversible. Confirma con el dueño.")
        : null;
    case "restore": {
      const stagedOnly = args.some((w) => w === "--staged" || w === "-S") && !args.some((w) => w === "--worktree" || w === "-W");
      return !stagedOnly && args.some((w) => [".", ":/", "*"].includes(w))
        ? ask("git restore sobre todo el árbol descarta cambios sin commitear de forma irreversible. Confirma con el dueño.")
        : null;
    }
    case "stash": {
      const s = (args.find((w) => !w.startsWith("-")) ?? "").toLowerCase();
      return s === "drop" || s === "clear" ? ask(`git stash ${s} borra trabajo guardado de forma irreversible. Confirma con el dueño.`) : null;
    }
    case "config":
      if (args.some((w) => ["--get", "--get-all", "--get-regexp", "--list", "-l"].includes(w))) return null;
      return args.some((w) => RISKY_CONFIG.test(w)) ? ask("git config de alias, hooks o ejecutables cambia cómo corre git. Confirma con el dueño.") : null;
    case "filter-branch":
    case "filter-repo":
      return ask(`git ${sub} reescribe toda la historia. Confirma con el dueño.`);
    case "reflog":
      return args.some((w) => w === "expire" || w === "delete") ? ask("git reflog expire/delete destruye la red de seguridad de la historia. Confirma con el dueño.") : null;
    case "rebase":
      return rest.some((w) => ["--abort", "--continue", "--skip", "--quit"].includes(w))
        ? null
        : ask("git rebase reescribe historia. Nunca sobre ramas compartidas (main, dev, sprint/*): confirma rama y comando con el dueño.");
    case "branch":
      return rest.some((w) => w === "-D" || w === "--delete" || w === "-d") && rest.some((w) => /^(main|master|dev|develop|sprint\/.*|release\/.*)$/.test(w))
        ? ask("Borrar una rama compartida. Confirma con el dueño.")
        : null;
    default:
      return null;
  }
}

const GH_VALUE_FLAGS = new Set(["-R", "--repo", "-H", "--hostname"]);
const GH_MUTATING = new Set([
  "create", "comment", "edit", "ready", "close", "merge", "reopen", "review", "delete", "archive", "unarchive", "rename", "fork", "run", "rerun", "cancel", "set", "add", "remove",
  "lock", "unlock", "transfer", "develop", "enable", "disable", "sync", "import", "update-branch", "revert", "pin", "unpin", "upload", "token", "login", "logout", "refresh",
  "install", "upgrade", "clone-label", "move",
]);

function checkGh(words) {
  // Positionals after consuming the values of -R/--repo/-H/--hostname wherever they appear.
  const pos = [];
  for (let i = 1; i < words.length; i++) {
    const w = words[i];
    if (GH_VALUE_FLAGS.has(w)) i++;
    else if (/^(--repo|--hostname)=/.test(w) || (w.startsWith("-") && w !== "-")) continue;
    else pos.push(w);
  }
  const [a, b] = [(pos[0] ?? "").toLowerCase(), (pos[1] ?? "").toLowerCase()];
  if (hasVar(a) || hasVar(b)) return ask("gh con un subcomando que viene de una variable: no puedo analizarlo. Confirma el comando exacto con el dueño.");
  if (a === "api") {
    let method = "";
    let fields = false;
    for (let i = 1; i < words.length; i++) {
      const w = words[i];
      let m;
      if (w === "-X" || w === "--method") method = words[i + 1] ?? "";
      else if ((m = /^-X(.+)$/.exec(w)) || (m = /^--method=(.*)$/.exec(w))) method = m[1];
      else if (/^(-f|-F|--field|--raw-field|--input)$/.test(w) || /^-[fF]./.test(w) || /^--(field|raw-field|input)=/.test(w)) fields = true;
    }
    if (method && method.toUpperCase() !== "GET") return ask(`gh api con método ${method.toUpperCase()} modifica GitHub. Confirma con el dueño.`);
    if (fields) return ask("gh api con -f/-F/--field/--input envía datos (equivale a POST). Confirma con el dueño.");
    if (pos.slice(1).some((p) => p.toLowerCase() === "graphql" || p.toLowerCase().endsWith("/graphql"))) return ask("gh api graphql puede ser una mutación. Confirma con el dueño.");
    return null;
  }
  if (a === "secret" || a === "variable") return ask(`gh ${a}: toca secretos o variables del repositorio. Confirma con el dueño.`);
  if (a === "release") return ["list", "view", "download"].includes(b) ? null : ask("gh release publica o modifica un release. Confirma el comando exacto con el dueño.");
  if (a === "alias" && ["set", "import"].includes(b)) return ask("gh alias set puede definir alias que ejecutan shell. Confirma con el dueño.");
  if (a === "pr" && (b === "merge" || b === "close")) return ask(`gh pr ${b}: el dueño mergea y cierra los PR. Confirma el comando exacto.`);
  if (a === "pr" && b === "review") return ask("gh pr review publica una revisión (aprobar o pedir cambios) con tu cuenta. Las revisiones de PR ajenos se publican como comentario y solo con aprobación del dueño.");
  if (a && GH_MUTATING.has(b)) return ask(`gh ${a} ${b}: escribe en GitHub (PR, issue, repo, workflow, ejecución o credenciales). Confirma el comando exacto con el dueño.`);
  return null;
}

function checkTerraform(words) {
  const sub = (words.slice(1).find((w) => !w.startsWith("-")) ?? "").toLowerCase();
  const args = words.slice(1);
  if (["fmt", "validate", "version", "help", "providers", "graph"].includes(sub) || args.includes("-version") || args.includes("--version")) return null;
  if (sub === "init" && args.some((w) => w === "-backend=false")) return null;
  return ask(`terraform/tofu ${sub || ""} puede tocar infraestructura o estado real. Solo fmt, validate e init -backend=false son libres: confirma el comando exacto con el dueño.`);
}

const AWS_VALUE_OPTS = new Set(["--profile", "--region", "--output", "--endpoint-url", "--query", "--color", "--ca-bundle", "--cli-read-timeout", "--cli-connect-timeout", "--cli-binary-format"]);
const GCLOUD_VALUE_OPTS = new Set(["--project", "--account", "--subscription", "--format", "--configuration"]);

function positionals(args, valueOpts = new Set()) {
  const out = [];
  for (let i = 0; i < args.length; i++) {
    if (valueOpts.has(args[i])) i++;
    else if (!args[i].startsWith("-")) out.push(args[i]);
  }
  return out;
}

function checkCloud(words, prog) {
  const args = words.slice(1);
  if (args.length === 0 || args.every((w) => ["--version", "version", "--help", "-h", "help"].includes(w))) return null;
  const pos = positionals(args, prog === "aws" ? AWS_VALUE_OPTS : GCLOUD_VALUE_OPTS).map((p) => p.toLowerCase());
  if (prog === "aws") {
    const [service, op = ""] = pos;
    if (service === "sts" && op === "get-caller-identity") return null;
    if (service === "s3" && op === "ls") return null;
    if (/^get-.*(secret|password|token|credential|parameter|decrypt|authorization)/.test(op)) {
      return ask(`aws ${service} ${op} devuelve secretos o credenciales. Confirma el comando exacto con el dueño.`);
    }
    if (/^(describe|list|get)-/.test(op)) return null;
  } else if (prog === "az" && pos[0] === "account" && pos[1] === "show") return null;
  else if (prog === "gcloud" && pos[0] === "config" && pos[1] === "list") return null;
  return ask(`CLI de nube (${prog}): actúa sobre cuentas reales. Solo lecturas conocidas (aws sts get-caller-identity y describe/list/get, az account show, gcloud config list) son libres: confirma el comando exacto con el dueño.`);
}

const DB_ENV = /^(PGHOST|PGSERVICE|PGSERVICEFILE|MYSQL_HOST|DATABASE_URL)$/i;
/** True when a DB-routing env var (assigned for one command or exported) may point at a non-local database. */
function dbEnvRemote(name, rawValue) {
  const value = rawValue.replace(/^['"]|['"]$/g, "");
  if (/^PGSERVICE(FILE)?$/i.test(name)) return true; // resolved through a file we cannot see
  if (!value) return false;
  if (hasVar(value)) return true;
  if (/^DATABASE_URL$/i.test(name)) {
    const m = URL_HOST.exec(value);
    return m ? !isLocalHost(m[1]) : true;
  }
  return !isLocalHost(value);
}

function checkDb(words, prog, assigns = []) {
  const args = words.slice(1);
  if (args.some((w) => w === "--version" || w === "--help" || w === "-V")) return null;
  const hosts = [];
  let unknown = false;
  for (let i = 0; i < args.length; i++) {
    const w = args[i];
    let m;
    if (w === "-h" || w === "--host") hosts.push(args[++i] ?? "");
    else if ((m = /^--host=(.+)$/.exec(w))) hosts.push(m[1]);
    else if (/^-h.+/.test(w)) hosts.push(w.slice(2));
    else if ((m = /^[a-z][a-z0-9+.-]*:\/\/(?:[^@/]*@)?(\[[^\]]+\]|[^/:?#]+)/i.exec(w))) hosts.push(m[1]);
    else if ((m = /(?:^|\s)host=([^\s]+)/.exec(w))) hosts.push(m[1]);
    else if (w.includes("$")) unknown = true;
  }
  for (const a of assigns) {
    const eq = a.indexOf("=");
    if (DB_ENV.test(a.slice(0, eq)) && dbEnvRemote(a.slice(0, eq), a.slice(eq + 1))) unknown = true;
  }
  if (unknown) return ask(`${prog} con un destino que no puedo verificar (variable de entorno como PGHOST/DATABASE_URL o un servicio). Confirma que no es una base real.`);
  const remote = hosts.find((h) => h && !isLocalHost(h));
  if (remote) return ask(`${prog} contra un host que no es localhost (${remote}): puede ser una base real. Confirma el comando exacto con el dueño.`);
  return null;
}

function checkDeploy(words, prog) {
  const args = words.slice(1).filter((w) => !w.startsWith("-"));
  const sub = (args[0] ?? "").toLowerCase();
  const safe = {
    vercel: ["whoami", "ls", "list", "inspect", "logs", "help", "--version", "login", "link", "pull", "dev", "build"],
    railway: ["whoami", "status", "logs", "list", "help", "login", "link", "version"],
    fly: ["status", "logs", "version", "help", "auth", "doctor", "apps", "platform", "ips", "releases", "config"],
  }[prog];
  if (words.some((w) => w === "--version" || w === "--help")) return null;
  if (prog === "fly" && sub === "apps" && (args[1] ?? "") !== "destroy") return null;
  if (safe.includes(sub)) return null;
  return ask(`${prog} ${sub || "(deploy)"}: despliega o cambia entornos reales. Confirma el comando exacto con el dueño.`);
}

const KUBECTL_READ = new Set(["get", "describe", "logs", "top", "version", "explain", "api-resources", "api-versions", "cluster-info", "diff", "events", "wait"]);
const KUBECTL_VALUE_OPTS = new Set(["-n", "--namespace", "--context", "--kubeconfig", "-s", "--server", "--cluster", "--user", "-l", "--selector", "-o", "--output"]);

/** Deploy/release/infra tools besides the ones with their own checker. Returns a decision, null, or undefined (not one of these). */
function checkRelease(prog, w) {
  const args = w.slice(1);
  const pos = positionals(args, prog === "kubectl" ? KUBECTL_VALUE_OPTS : new Set()).map((p) => p.toLowerCase());
  const askFor = (what) => ask(`${what}: publica, despliega o cambia entornos reales. Confirma el comando exacto con el dueño.`);
  switch (prog) {
    case "kubectl":
      if (pos[0] === "config" && ["view", "get-contexts", "current-context"].includes(pos[1])) return null;
      if (pos[0] === "auth" && pos[1] === "can-i") return null;
      if (KUBECTL_READ.has(pos[0] ?? "") && !pos.slice(1).some((p) => p.startsWith("secret"))) return null;
      return args.length && !args.every((x) => ["--help", "-h", "version", "--version"].includes(x)) ? askFor(`kubectl ${pos[0] ?? ""}`) : null;
    case "helm":
      return ["install", "upgrade", "uninstall", "delete", "rollback", "push"].includes(pos[0]) ? askFor(`helm ${pos[0]}`) : null;
    case "docker":
      return pos.slice(0, 2).includes("push") || args.includes("--push") ? askFor("docker push") : null;
    case "npm":
    case "pnpm":
    case "yarn":
    case "bun":
      return !args.includes("--dry-run") && pos.slice(0, 2).some((p) => ["publish", "unpublish", "deprecate", "dist-tag"].includes(p)) ? askFor(`${prog} publish`) : null;
    case "pulumi":
      return ["up", "destroy", "refresh", "import", "cancel", "update", "state"].includes(pos[0]) || (pos[0] === "stack" && ["rm", "import"].includes(pos[1])) ? askFor(`pulumi ${pos[0]}`) : null;
    case "cdk":
      return ["deploy", "destroy", "bootstrap", "import", "migrate", "watch"].includes(pos[0]) ? askFor(`cdk ${pos[0]}`) : null;
    case "supabase": {
      const key = `${pos[0] ?? ""} ${pos[1] ?? ""}`;
      return ["db push", "db reset", "functions deploy", "functions delete", "secrets set", "secrets unset", "migration up", "projects delete", "branches delete"].includes(key) ? askFor(`supabase ${key}`) : null;
    }
    case "prisma": {
      const key = `${pos[0] ?? ""} ${pos[1] ?? ""}`;
      return ["migrate deploy", "migrate resolve", "migrate reset", "db push", "db execute"].includes(key) ? askFor(`prisma ${key}`) : null;
    }
    case "alembic":
      return ["upgrade", "downgrade", "stamp"].includes(pos[0]) ? askFor(`alembic ${pos[0]}`) : null;
    case "netlify":
      return ["deploy", "env:set", "env:unset", "env:import", "sites:delete"].includes(pos[0]) ? askFor(`netlify ${pos[0]}`) : null;
    default:
      return undefined;
  }
}

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const URL_HOST = /^[a-z][a-z0-9+.-]*:\/\/(?:[^@/]*@)?(\[[^\]]+\]|[^/:?#]+)/i;
const BARE_LOCAL = /^(localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)(:\d+)?(\/|$)/i;

/** curl / wget / Invoke-WebRequest that send data or use a mutating method against a non-local host. */
function checkHttp(prog, w) {
  const args = w.slice(1);
  let mutating = false;
  const hosts = [];
  let bareLocal = false;
  // `curl -G` / `--get` turns -d data into a query string: still a GET.
  const getMode = prog === "curl" && args.some((a) => a === "--get" || /^-[A-Za-z]*G[A-Za-z]*$/.test(a));
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    let m;
    if (prog === "curl") {
      if (a === "-X" || a === "--request") mutating ||= MUTATING_METHODS.has((args[i + 1] ?? "").toUpperCase());
      else if ((m = /^-X(.+)$/.exec(a)) || (m = /^--request=(.+)$/.exec(a))) mutating ||= MUTATING_METHODS.has(m[1].toUpperCase());
      else if (/^--(form(-string)?|json|upload-file)(=.*)?$/.test(a) || /^-[A-Za-z]*[FT]/.test(a)) mutating = true;
      else if (/^--data(-[a-z]+)?(=.*)?$/.test(a) || /^-[A-Za-z]*d/.test(a)) mutating ||= !getMode;
    } else if (prog === "wget") {
      if (/^--(post-data|post-file|body-data|body-file)(=.*)?$/.test(a)) mutating = true;
      else if (a === "--method") mutating ||= MUTATING_METHODS.has((args[i + 1] ?? "").toUpperCase());
      else if ((m = /^--method=(.+)$/.exec(a))) mutating ||= MUTATING_METHODS.has(m[1].toUpperCase());
    } else {
      const la = a.toLowerCase();
      if (la === "-method") mutating ||= MUTATING_METHODS.has((args[i + 1] ?? "").toUpperCase());
      else if (la === "-body" || la === "-infile") mutating = true;
    }
    if ((m = URL_HOST.exec(a))) hosts.push(m[1]);
    else if (BARE_LOCAL.test(a)) bareLocal = true;
  }
  if (!mutating) return null;
  if (hosts.length === 0 && !bareLocal) return ask(`${prog} con datos o método de escritura hacia un destino que no puedo verificar. Confirma el comando exacto con el dueño.`);
  const remote = hosts.find((h) => !isLocalHost(h));
  if (remote) return ask(`${prog} con datos o método de escritura hacia ${remote}: modifica un servicio externo. Confirma el comando exacto con el dueño.`);
  return null;
}

const CODE_FLAG = /^--(eval|print)$|^-[A-Za-z]*[ecEpr]$/;
const INTERPRETERS = /^(node|nodejs|python[\d.]*|py|ruby|perl|php|deno)$/;

function checkInterpreter(prog, rest) {
  if (rest.includes("--check")) return null;
  let code = null;
  if (prog === "deno" && rest[0] === "eval") code = rest.slice(1).join(" ");
  else {
    const i = rest.findIndex((x) => CODE_FLAG.test(x));
    if (i >= 0) code = rest.slice(i + 1).join(" ");
  }
  return code !== null && INDIRECT_CODE.test(code)
    ? ask("Código en línea (node -e, python -c, ...) que puede lanzar otros procesos: no puedo analizarlo. Confirma el comando exacto con el dueño.")
    : null;
}

/** Targets of output redirections (`>`, `>>`, `2>`, `&>`, `>|`) found in the words. */
function redirectTargets(words) {
  const out = [];
  words.forEach((w, k) => {
    const idx = w.lastIndexOf(">");
    if (idx < 0) return;
    let t = w.slice(idx + 1).replace(/^\|/, "");
    if (/^&(\d+|-)$/.test(t)) return; // fd duplication/close (2>&1, >&2, >&-) is not a file
    if (t.startsWith("&")) t = t.slice(1); // >&file / &>file write to a file
    if (!t) t = words[k + 1] ?? ""; // `> file`, `>& file`
    if (t && !/^&(\d+|-)$/.test(t)) out.push(t);
  });
  return out;
}

const POLICY_REASON =
  "Esto escribe en archivos de política del proyecto (`.claude/hooks|settings|factory.json`, `.github/workflows`, `.git/hooks`, `CODEOWNERS`, `.gitleaksignore`): son las reglas que protegen el repositorio. Confirma con el dueño el cambio exacto.";

function isReadOnly(prog, w) {
  const rest = w.slice(1);
  if (prog === "tree") return !rest.some((x) => x === "-o" || x === "--output");
  if (READ_ONLY.has(prog)) return true;
  const positional = rest.filter((x) => !x.startsWith("-"));
  if (prog === "git") return READ_ONLY_GIT.has(gitSub(w).sub);
  if (prog === "node") return rest.includes("--check") || rest.includes("-c");
  if (prog === "sed") return !rest.some((x) => x === "--in-place" || /^--in-place=/.test(x) || /^-[A-Za-z]*i/.test(x));
  if (prog === "find") return !rest.some((x) => /^-(delete|exec|execdir|ok|okdir|fprint0?|fprintf|fls)$/.test(x));
  if (prog === "awk" || prog === "gawk") return !rest.some((x, k) => (x === "-i" && /inplace/.test(rest[k + 1] ?? "")) || /^-i\s*inplace/.test(x) || /system\s*\(|>/.test(x));
  if (prog === "sort") return !rest.some((x) => x === "-o" || x.startsWith("--output") || /^-[A-Za-z]*o/.test(x));
  if (prog === "uniq") return positional.length < 2;
  if (prog === "xxd") return !rest.some((x) => /^-[A-Za-z]*r/.test(x));
  if (prog === "prettier") return rest.some((x) => ["--check", "-c", "--list-different", "-l"].includes(x)) && !rest.includes("--write");
  if (/^python[\d.]*$/.test(prog) || prog === "py") return rest[0] === "-m" && rest[1] === "json.tool" && rest.slice(2).filter((x) => !x.startsWith("-")).length <= 1;
  return false;
}

/** Writes to policy files through the shell (redirects, tee, sed -i, rm, cp, mv, Set-Content, ...). */
function checkPolicyWrites(words, w, prog) {
  const scan = prog === "git" ? [w[0], ...withoutValues(w.slice(1))] : words; // commit messages are not paths
  if (redirectTargets(scan).some(isPolicy)) return ask(POLICY_REASON);
  if (isReadOnly(prog, w)) return null;
  let candidates = scan === words ? w.slice(1) : scan.slice(1);
  if (prog === "cp" || prog === "copy" || prog === "copy-item") candidates = candidates.slice(-1);
  return candidates.some((x) => !x.includes(">") && isPolicy(x)) ? ask(POLICY_REASON) : null;
}

const HOOK_ENV_NAME = /^(HUSKY|HUSKY_SKIP_HOOKS|SKIP|LEFTHOOK|LEFTHOOK_EXCLUDE|GIT_CONFIG(_[A-Z0-9_]+)?)$/i;
const ENV_SETTERS = new Set(["export", "declare", "typeset", "local", "readonly", "set", "setx", "setenv", "set-item", "si", "new-item", "ni", "set-content", "sc"]);
const HOOK_ENV_REASON =
  "Exportar/definir HUSKY, SKIP, LEFTHOOK o GIT_CONFIG_* desactiva o cambia los hooks de git para el resto de la sesión: equivale a --no-verify. Confirma con el dueño.";

/** `export X=1`, `declare -x X=1`, `setx X 1`, `$env:X = 1`, `Set-Item env:X 1`: ask for hook-skipping or DB-routing variables. */
function checkEnvSet(words, prog) {
  const pairs = []; // [name, value]
  const isPsSetter = ["set-item", "si", "new-item", "ni", "set-content", "sc"].includes(prog);
  words.forEach((x, i) => {
    let m;
    if ((m = /^\$env:([A-Za-z_]\w*)(?:\+?=(.*))?$/i.exec(x))) {
      if (m[2] !== undefined) pairs.push([m[1], m[2]]);
      else if (/^\+?=$/.test(words[i + 1] ?? "")) pairs.push([m[1], words[i + 2] ?? ""]);
    } else if (isPsSetter && (m = /^env:([A-Za-z_]\w*)$/i.exec(x))) pairs.push([m[1], words[i + 1] ?? ""]);
    else if (i > 0 && ENV_SETTERS.has(prog) && !x.startsWith("-") && (m = /^([A-Za-z_]\w*)(?:=(.*))?$/.exec(x))) {
      pairs.push([m[1], m[2] ?? (prog === "setx" ? (words[i + 1] ?? "") : "")]);
    }
  });
  for (const [name, value] of pairs) {
    if (HOOK_ENV_NAME.test(name)) return ask(HOOK_ENV_REASON);
    if (DB_ENV.test(name) && dbEnvRemote(name, value)) return ask(`Exportar ${name} hacia un destino que no puedo verificar como local: los clientes de base de datos de esta sesión apuntarían a una base real. Confirma con el dueño.`);
  }
  return null;
}

const FIND_EXEC = new Set(["-exec", "-execdir", "-ok", "-okdir"]);
/** Commands carried by `find -exec ... ;|+`. */
function findExecCommands(rest) {
  const out = [];
  for (let i = 0; i < rest.length; i++) {
    if (!FIND_EXEC.has(rest[i])) continue;
    const cmd = [];
    for (i++; i < rest.length && rest[i] !== ";" && rest[i] !== "+"; i++) cmd.push(rest[i]);
    if (cmd.length) out.push(cmd.join(" "));
  }
  return out;
}

const DOCKER_VALUE = new Set(["-H", "--host", "-c", "--context", "--config", "-l", "--log-level", "-f", "--file", "-p", "--project-name", "--profile", "--env-file", "--project-directory", "-e", "--env", "-u", "--user", "-w", "--workdir", "--detach-keys", "--index"]);
/** Words of the command run by `docker exec <container> <cmd>` / `docker compose exec <svc> <cmd>` (null when it is not an exec). */
function dockerExecCommand(w, prog) {
  let i = 1;
  const skipOpts = () => {
    while (i < w.length && w[i].startsWith("-") && w[i] !== "--") i += DOCKER_VALUE.has(w[i]) ? 2 : 1;
  };
  skipOpts();
  if (prog === "docker" && w[i] === "compose") {
    i++;
    skipOpts();
  } else if (prog === "docker" && w[i] === "container") i++;
  if ((w[i] ?? "").toLowerCase() !== "exec") return null;
  i++;
  skipOpts();
  if (w[i] === "--") i++;
  i++; // container or service
  return w.slice(i);
}

/** Text of a PowerShell script block (`{ ... }`) in the words of Invoke-Command / Start-Job, or null. */
function scriptBlock(rest) {
  const text = rest.join(" ");
  const open = text.indexOf("{");
  return open < 0 ? null : text.slice(open + 1).replace(/\}\s*$/, "");
}

/** Decision for one segment (array of words), or null. */
function checkSegment(words, shell, depth) {
  const un = unwrap(words);
  let { w } = un;
  const { assigns, extra } = un;
  let r = null;
  for (const e of extra) r = merge(r, depth < 4 ? evaluateString(e, shell, depth + 1) : ask("Comando anidado demasiado profundo para analizarlo."));
  if (!w.length) return r;
  // `git-send-pack`, `/usr/lib/git-core/git-remote-https`: the dashed forms of git subcommands
  const dashed = /^git-([a-z][a-z-]*)$/.exec(baseName(w[0]));
  if (dashed) w = ["git", dashed[1], ...w.slice(1)];
  if (/\s/.test(w[0]) && depth < 4) r = merge(r, evaluateString(w.join(" "), shell, depth + 1)); // watch "git push"
  const prog = progName(w[0]);
  const rest = w.slice(1);
  r = merge(r, checkPolicyWrites(words, w, prog));
  r = merge(r, checkEnvSet(w, prog));
  if (isVariable(w[0])) return merge(r, ask("El programa a ejecutar viene de una variable: no puedo analizarlo. Confirma el comando exacto con el dueño."));
  if (prog === "find" && depth < 4) for (const c of findExecCommands(rest)) r = merge(r, evaluateString(c, shell, depth + 1));
  if (["docker", "docker-compose", "podman"].includes(prog) && depth < 4) {
    const inner = dockerExecCommand(w, prog === "docker-compose" ? "compose" : prog);
    if (inner?.length) r = merge(r, evaluateString(inner.join(" "), shell, depth + 1));
  }
  if (["invoke-command", "icm", "start-job", "sajb", "start-threadjob"].includes(prog)) {
    const block = scriptBlock(rest);
    if (block !== null && depth < 4) r = merge(r, evaluateString(block, shell, depth + 1));
  }
  if ((prog === "source" || prog === ".") && rest.at(-1) === "<") return merge(r, ask("source <(...) ejecuta la salida de un comando que no puedo analizar. Confirma con el dueño."));
  if (prog === "eval") {
    if (depth < 4) r = merge(r, evaluateString(rest.join(" "), shell, depth + 1));
    return merge(r, ask("eval ejecuta texto que no puedo analizar. Confirma el comando exacto con el dueño."));
  }
  if (prog === "alias" || prog === "set-alias" || prog === "new-alias") {
    return prog === "alias" && !rest.some((x) => x.includes("=")) ? r : merge(r, ask("Definir un alias puede esconder otro comando (git push, gh pr merge...). Confirma con el dueño."));
  }
  if (SHELLS.has(prog) || EVALS.has(prog)) {
    const inner = [];
    const ps = POWERSHELLS.has(prog);
    let stdin = false;
    let encoded = false;
    let info = false;
    for (const word of rest) {
      const lw = word.toLowerCase();
      if (word === "-") stdin = true;
      else if (["--version", "--help", "-version", "-?", "-help"].includes(lw)) info = true;
      else if (ps && /^-(e|ec|enc|encodedcommand)$/.test(lw)) encoded = true;
      else if (lw === "-s" && !ps && prog !== "cmd") stdin = true;
      else if ((word.startsWith("-") && !/\s/.test(word)) || (prog === "cmd" && /^\/[a-z]$/i.test(word))) continue;
      else inner.push(word);
    }
    if (EVALS.has(prog) && inner.some(hasVar)) r = merge(r, ask("Invoke-Expression con una variable: ejecuta texto que no puedo analizar. Confirma con el dueño."));
    if (EVALS.has(prog) && !info && inner.length === 0) r = merge(r, ask("iex / Invoke-Expression leyendo el pipeline (iwr ... | iex): ejecuta texto descargado que no puedo analizar. Confirma con el dueño."));
    if (SHELLS.has(prog) && !info && inner.some((x) => (prog === "cmd" ? /%\w+%|\$/ : /[$`]/).test(x))) {
      r = merge(r, ask(`${prog} -c con una sustitución o variable ($(...), \`...\`, $VAR): el comando final se genera en ejecución y no puedo analizarlo. Confirma el comando exacto con el dueño.`));
    }
    if (SHELLS.has(prog) && rest.at(-1) && /^<+$/.test(rest.at(-1))) r = merge(r, ask(`${prog} <(...) ejecuta la salida de un comando que no puedo analizar. Confirma con el dueño.`));
    if (depth < 4) for (const s of [...inner, inner.join(" ")]) r = merge(r, evaluateString(s, shell, depth + 1));
    if (SHELLS.has(prog) && !info && (stdin || encoded || inner.length === 0)) {
      r = merge(r, ask(`${prog} leyendo comandos de stdin (o codificados): no puedo analizar lo que ejecutará. Confirma el comando exacto con el dueño.`));
    }
    return r;
  }
  if (INTERPRETERS.test(prog)) return merge(r, checkInterpreter(prog, rest));
  const release = checkRelease(prog, w);
  if (release !== undefined) return merge(r, release);
  if (prog === "git") r = merge(r, checkGit(w, assigns));
  else if (prog === "gh") r = merge(r, checkGh(w));
  else if (prog === "terraform" || prog === "tofu" || prog === "terragrunt") r = merge(r, checkTerraform(w));
  else if (prog === "aws" || prog === "az" || prog === "gcloud" || prog === "gsutil") r = merge(r, checkCloud(w, prog));
  else if (DB_CLIENTS.has(prog)) r = merge(r, checkDb(w, prog, assigns));
  else if (prog === "vercel" || prog === "railway") r = merge(r, checkDeploy(w, prog));
  else if (prog === "fly" || prog === "flyctl") r = merge(r, checkDeploy(w, "fly"));
  else if (prog === "curl" || prog === "wget") r = merge(r, checkHttp(prog, w));
  else if (["invoke-webrequest", "invoke-restmethod", "iwr", "irm"].includes(prog)) r = merge(r, checkHttp("iwr", w));
  else if (prog === "start-process") {
    const inner = rest.filter((x) => !x.startsWith("-"));
    if (inner.length && depth < 4) r = merge(r, evaluateString(inner.join(" "), shell, depth + 1));
  }
  return r;
}

const COPIERS = new Set(["cp", "mv", "ln", "install", "rsync", "copy", "move", "ren", "rename", "copy-item", "cpi", "move-item", "mi", "rename-item", "rni"]);
const WRITERS = new Set(["tee", "set-content", "sc", "add-content", "ac", "out-file"]);
const METADATA_ONLY = new Set(["test", "[", "[[", "ls", "dir", "stat", "file", "gi", "get-item", "test-path", "gci", "get-childitem", "cd", "pushd", "set-location", "sl", "echo", "write-output", "write-host", "rm", "del", "remove-item", "ri", "git"]);
const ENV_FLOW_REASON =
  "Esta cadena copia, mueve, enlaza o redirige un archivo `.env*` y además añade/commitea archivos (git add, commit -a, stash): el contenido de .env acabaría versionado bajo otro nombre. Los .env* contienen secretos y nunca se versionan (solo .env.example).";
const bareEnv = (x) => x.replace(/^<+/, "").replace(/^(if|of)=/, "");
/** A word that is (or may expand to) a `.env*` file other than .env.example. */
const envish = (x) => {
  const b = bareEnv(x);
  return isEnvFile(b) || (path.basename(b.replace(/\\/g, "/")).startsWith(".") && globHitsEnv(b));
};

/** True if a segment stages files for a commit (`git add`, `git commit -a/<paths>`, `git stash`). */
function stagesFiles(w) {
  if (progName(w[0]) !== "git") return false;
  const { sub, rest } = gitSub(w);
  if (sub === "add" || sub === "stage") return true;
  if (sub === "stash") return !["list", "show", "drop", "clear", "pop", "apply", "branch"].includes((withoutValues(rest).find((x) => !x.startsWith("-")) ?? "").toLowerCase());
  if (sub === "commit") return withoutValues(rest).some((x) => x === "--all" || shortFlag(x, "a")) || pathWords(rest).length > 0;
  return false;
}

/** `cp .env x && git add x`, `cat .env > x; git add x`, `Copy-Item .env x; git add x`: a .env copy that gets staged in the same chain. */
function checkEnvFlow(segments) {
  let flows = false;
  let stages = false;
  let writer = false;
  let readsEnv = false;
  for (const seg of segments) {
    const { w } = unwrap(seg);
    if (!w.length) continue;
    const dashed = /^git-([a-z][a-z-]*)$/.exec(baseName(w[0]));
    const ww = dashed ? ["git", dashed[1], ...w.slice(1)] : w;
    const prog = progName(ww[0]);
    if (stagesFiles(ww)) stages = true;
    if (WRITERS.has(prog)) writer = true;
    const allRedirs = redirectTargets(seg);
    const redirs = allRedirs.filter((t) => t !== "/dev/null" && t !== "nul" && t !== "$null");
    // a destination (redirect target, or the args of a writer like tee/Set-Content) is written, not read
    const isRedirWord = (x) => allRedirs.includes(x) || /^\d*>/.test(x) || x === "&>";
    if (COPIERS.has(prog)) {
      const named = ww.findIndex((x) => /^-(destination|dest)$/i.test(x));
      const positional = ww.slice(1).filter((x) => !x.startsWith("-"));
      const sources = named >= 0 ? positional.filter((x) => x !== ww[named + 1]) : positional.slice(0, Math.max(1, positional.length - 1));
      if (sources.some(envish)) flows = true;
    } else if (prog === "dd") {
      if (ww.some((x) => /^if=/.test(x) && envish(x))) flows = true;
    } else if (!METADATA_ONLY.has(prog) && !WRITERS.has(prog) && ww.slice(1).some((x) => !isRedirWord(x) && envish(x) && (!x.startsWith("-") || x.startsWith("<")))) {
      readsEnv = true;
      if (redirs.length > 0) flows = true;
    }
  }
  if (readsEnv && writer) flows = true;
  return flows && stages ? deny(ENV_FLOW_REASON) : null;
}

/** Joins a path to the virtual cwd and normalises `.`/`..`. null = unknown (absolute, `~`, variable, `cd -`, or above the project). */
function resolveCwd(cwd, target) {
  if (cwd === null) return null;
  const t = target.replace(/\\/g, "/").replace(/^['"]|['"]$/g, "");
  if (t === "-" || /^(\/|~|[A-Za-z]:|\$|%)/.test(t)) return null;
  const parts = cwd ? cwd.split("/") : [];
  for (const seg of t.split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") {
      if (!parts.length) return null;
      parts.pop();
    } else parts.push(seg);
  }
  return parts.join("/").toLowerCase();
}
const inPolicyCwd = (c) => /^(\.claude|\.github\/workflows|\.git\/hooks)(\/|$)/.test(c);

const CD_PROGS = new Set(["cd", "pushd", "set-location", "sl"]);

function evaluateString(command, shell, depth = 0) {
  const { segments, nested, interp } = tokenize(command, shell);
  let result = null;
  // virtual cwd tracked through the chain: "" = project root, null = unknown/outside the project
  let cwd = "";
  let wasInPolicy = false;
  for (const seg of segments) {
    result = merge(result, checkSegment(seg, shell, depth));
    const { w } = unwrap(seg);
    if (!w.length) continue;
    const prog = progName(w[0]);
    const redirs = redirectTargets(seg);
    if (!CD_PROGS.has(prog) && (redirs.length > 0 || !isReadOnly(prog, w))) {
      if (cwd === null ? wasInPolicy : inPolicyCwd(cwd)) result = merge(result, ask(POLICY_REASON));
      else if (cwd !== "" && [...w.slice(1).filter((x) => !x.startsWith("-")), ...redirs].some((x) => isPolicy(resolveCwd(cwd, x) ?? ""))) result = merge(result, ask(POLICY_REASON));
    }
    if (CD_PROGS.has(prog)) {
      const target = w.slice(1).find((x) => !x.startsWith("-"));
      cwd = target === undefined ? null : resolveCwd(cwd, target);
      if (cwd !== null && inPolicyCwd(cwd)) wasInPolicy = true;
    }
  }
  result = merge(result, checkEnvFlow(segments));
  if (/SetEnvironmentVariable\s*\(\s*['"](HUSKY|HUSKY_SKIP_HOOKS|SKIP|LEFTHOOK|GIT_CONFIG\w*)['"]/i.test(command)) result = merge(result, ask(HOOK_ENV_REASON));
  if (depth < 4) for (const n of nested) result = merge(result, evaluateString(n, shell, depth + 1));
  if (interp.some((body) => INDIRECT_CODE.test(body))) {
    result = merge(result, ask("Un intérprete lee código por heredoc que puede lanzar otros procesos: no puedo analizarlo. Confirma el comando exacto con el dueño."));
  }
  return result;
}

/**
 * Pure entry point used by the tests.
 * @param {{tool_name?: string, tool_input?: {command?: string}}} input hook payload
 * @returns {{decision: "ask"|"deny", reason: string} | null}
 */
export function evaluate(input) {
  const command = input?.tool_input?.command;
  if (typeof command !== "string" || !command.trim()) return null;
  const shell = /powershell/i.test(String(input.tool_name ?? "")) ? "powershell" : "bash";
  return evaluateString(command, shell);
}

export function toHookOutput(decision) {
  return {
    hookSpecificOutput: {
      hookEventName: "PreToolUse",
      permissionDecision: decision.decision,
      permissionDecisionReason: decision.reason,
    },
  };
}

async function main() {
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    return; // never break the session on a malformed payload
  }
  const decision = evaluate(input);
  if (decision) process.stdout.write(JSON.stringify(toHookOutput(decision)) + "\n");
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(() => {});
}
