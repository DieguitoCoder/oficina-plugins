# Software Factory template

Client-agnostic project template shipped inside the `oficina` plugin. `/oficina:nuevo-proyecto`
scaffolds a new project from it by following the procedure below. Method and rationale:
[`PLAYBOOK.md`](./PLAYBOOK.md) in this same folder (Spanish, owner-facing; it is a verbatim copy of
`docs/software-factory/PLAYBOOK.md` in the office source repo, kept equal by a test, so it travels with the plugin).

Nothing here is specific to a client. Everything project-specific goes in the project's
`CLAUDE.md` (`## Project specifics`) and `.claude/factory.json`.

Where the template lives at runtime: `${CLAUDE_PLUGIN_ROOT}/templates/software-factory/`
(read-only; copy files out, never edit them in place). **Throughout this document `<template>` means exactly that
folder** (`${CLAUDE_PLUGIN_ROOT}/templates/software-factory/`) and `<project-dir>` the project being scaffolded.

**Requirement on Windows: Git for Windows (Git Bash).** Claude Code runs hook commands through the
shell it uses for the Bash tool, which on Windows is Git Bash. The hook commands in `settings.hooks.json`
use `$CLAUDE_PROJECT_DIR`, which only expands in a POSIX shell: with PowerShell or cmd they fail with exit 1
and the guards stay silently inert. The scaffold therefore ends with a mandatory smoke test (step 5 below).

## Layout and rename map

Some paths are stored under safe names so the plugin build, git tooling and editors never treat
them as live configuration (a `.claude/` or `.github/` folder inside a plugin, or a `.gitleaksignore`
that would affect the source repo). **The scaffolder renames them when copying:**

| Stored in the template | Copy to the project as | Notes |
|---|---|---|
| `_claude/hooks/{guard-bash,guard-edits,post-pr-create,session-start}.mjs` | `.claude/hooks/*.mjs` | Zero-dependency Node >= 22 hooks. Copied by `install-hooks.mjs`. `install-hooks.mjs` itself stays in the template: run it from there, do not copy it. |
| `settings.hooks.json` | merged into `.claude/settings.json` | Merged by `install-hooks.mjs` (see "Merging the hooks"); never overwrite existing settings. |
| `factory.example.json` | `.claude/factory.json` | Fill it in, then validate it (step 4 of the procedure). |
| `factory.schema.json` | `.claude/factory.schema.json` | Referenced by `$schema`. |
| `CLAUDE.md.tpl` | `CLAUDE.md` | Replace `{{PROJECT_NAME}}`, then fill `## Project specifics`. |
| `kit/NN-*.md` | `docs/kit/NN-*.md` | Spanish owner-facing docs. **All 16 are always copied**; those that do not apply get a "No aplica" block (see the size table). |
| `ci/github/pull_request_template.md` | `.github/pull_request_template.md` | |
| `ci/github/ISSUE_TEMPLATE/*.md` | `.github/ISSUE_TEMPLATE/*.md` | |
| `ci/workflows/ci-<profile>.yml` | `.github/workflows/ci.yml` | One per repo, pick by profile. |
| `ci/scripts/check_breaking.sh` | `scripts/check_breaking.sh` | `chmod +x`. Only with a contract. |
| `ci/gitleaksignore` | `.gitleaksignore` | Keep the justified-entry header. |
| `ci/checkov/README.md` | `.ci/checkov/README.md` | IaC profiles only. |
| `ci/tests/db_fixtures.py.example` | `tests/db_fixtures.py` | Drop `.example`; Python + Postgres only. |
| `checklists/*.md` | `docs/checklists/*.md` | |
| `retro/retro-template.md` | `docs/retro/retro-template.md` | |
| `metrics.md` | `docs/metrics.md` | |

Also create empty `docs/kit/anexos/` (client or company standards) with a `.gitkeep`, and make sure
the project `.gitignore` contains `.env`, `.env.*` and `!.env.example`.

## Size and profile selection

`.claude/factory.json` records the choice (`size`: S, M or L; `profiles`: back, front, mobile, infra).
Legend: **R** required, **I** if it applies, **-** not needed for this size. A kit doc that does not apply is **never omitted**: it is still copied, with the "No aplica" block described below. The kit-doc rows of this table must match the table in `kit/00-LEEME.md` (a test enforces it).

| Kit doc | S | M | L |
|---|---|---|---|
| 00 leeme, 01 vision, 08 historias, 11 estandares, 14 pendientes | R | R | R |
| 02 arquitectura, 03 datos, 07 seguridad | - | R | R |
| 04 contrato (front and back separate), 05 logica | - | I | R |
| 15 diseno (has UI) | I | R | R |
| 06 ingesta (ingests data) | - | I | I |
| 09 plan, 12 glosario, 13 flujos | I | I | R |
| 10 flujo git | I | R | R |

| Other files | S | M | L |
|---|---|---|---|
| `CLAUDE.md`, `.claude/` (hooks, settings, factory.json), `.gitleaksignore` | R | R | R |
| `.github/` PR template and issue templates | R | R | R |
| CI workflow for each repo's profile | R (lint, build, test) | R | R |
| `check_breaking.sh` and the `contract-check` job | - | I (separate front/back) | R |
| `checklists/release.md`, `checklists/post-deploy.md` (copied to `docs/checklists/`) | - | R | R |
| `db_fixtures.py` | I (Python + DB) | I | I |
| `.ci/checkov` | - | I (IaC) | R if IaC |
| `retro/`, `metrics.md` | - | I | R |

CI snippet by profile: `python-fastapi` -> `ci-python-fastapi.yml`; every Node/TypeScript profile
(`node-nest`, `node-express`, `nextjs-fullstack`, `angular`, `react-vite`, `nextjs`, `expo`, `tauri`,
`electron`) -> `ci-node.yml`. Infra profiles other than `none` add the `iac` checks (Checkov) and an
IaC-only PR rule; deployment workflows are project work (Ford), not part of this template.

**A generic "node" or "typescript" is not a profile.** `factory.json` only accepts the concrete values of
`factory.schema.json`. When the owner says just "node", ask which one: back `node-nest`, `node-express` or
`nextjs-fullstack`; front `angular`, `react-vite` or `nextjs`; mobile or desktop `expo`, `tauri` or `electron`.
Never guess and never write `node` in `factory.json`.

The profile snippets are documented examples to adapt, not generators.

## Scaffolding procedure (for `/oficina:nuevo-proyecto`)

1. **Ask** the owner (Spanish): project name, type, size S/M/L, repos (`owner/name` + role), profiles
   (concrete ones, see above), human reviewers and teams to remove from auto-requested PRs, integration and release branches.
2. **Never** touch repositories the owner did not name. Work only inside the target project directory.
3. Copy `CLAUDE.md.tpl` -> `CLAUDE.md` and replace `{{PROJECT_NAME}}`.
4. Create `.claude/`: copy `factory.schema.json` and write `factory.json` from `factory.example.json` with the
   owner's answers, then validate it against the schema (exit code 0 = valid, 1 = errors listed, 2 = unreadable file):
   ```
   node <template>/_claude/hooks/validate-factory.mjs <project-dir>/.claude/factory.json
   ```
   Fix every reported error before going on. Do **not** copy the hooks by hand (see step 5).
5. **Install the hooks and smoke-test them** (mandatory). Show the owner the dry run, get an explicit OK, then run:
   ```
   node <template>/_claude/hooks/install-hooks.mjs --project <project-dir> --dry-run
   node <template>/_claude/hooks/install-hooks.mjs --project <project-dir>
   ```
   The installer copies the four hooks into `.claude/hooks/`, merges `settings.hooks.json` into
   `.claude/settings.json` (see "Merging the hooks") and then pipes a fake `git push` PreToolUse payload (and a fake
   write to `.claude/settings.json`) through the **exact configured commands**, using Git Bash on Windows.
   It requires `"permissionDecision":"ask"` and exits 1 otherwise. **If the smoke test fails, tell the owner
   in plain words that the guards are inert and stop the scaffold until it is fixed** (usually: Git for Windows
   missing, `node` not on the PATH of Git Bash, or a hook file not copied). Do not continue as if the project were protected.
6. Create `docs/kit/` with **all 16 docs**. For each doc the size table marks as not needed, or that does not apply
   to this project, put a block at the very top, before the doc's header:
   ```
   > **No aplica — <motivo en una línea>.** Decidido el <fecha>; revisar si cambia el alcance.
   ```
   This is the one and only format: the instruction line in every kit doc header, `CLAUDE.md` and this README use it.
   Keep the rest of the file (header, change log, guide text) so it can be filled in later. Set the real project
   name where a doc says so, and mark the doc in the "Aplica a este proyecto" column of `00-LEEME`.
7. Copy the `.github/` files and the CI snippet for each repo's profile; copy `.gitleaksignore`.
   Add `scripts/check_breaking.sh` (+ `chmod +x`) when there is a contract; add the fixtures for Python + Postgres.
8. For M and L copy `docs/checklists/`, and for L also `docs/retro/` and `docs/metrics.md`.
9. Ensure `.gitignore` ignores `.env`, `.env.*` (keeping `!.env.example`) and `.vigilante/` (PR watcher state), and
   create an `.env.example` listing only variable names.
10. Run `node --check .claude/hooks/*.mjs`, re-run `node <template>/_claude/hooks/validate-factory.mjs <project-dir>/.claude/factory.json`
    and verify nothing client-specific or secret was copied.
11. Show the owner the file list and the smoke-test result, then stop. Commits, pushes and PRs follow the project's own rules
    (`CLAUDE.md` non-negotiables): nothing is pushed without the owner approving the exact command.
12. Continue with the lifecycle phases of PLAYBOOK §2 (Clio kickoff first), filling each kit doc before moving on.

### Merging the hooks

`install-hooks.mjs` deep-merges per event and is idempotent: existing `.claude/settings.json` is parsed (invalid JSON
aborts without writing), every other key and every existing hook entry is kept, our entries are **appended** per event
(`PreToolUse`, `PostToolUse`, `SessionStart`) as new matcher entries, and a hook whose `command` already exists
is skipped, so running it twice changes nothing. A hook file already in `.claude/hooks/` that differs from the template
is kept and reported as `differs` (use `--force` to overwrite it). `--smoke-only` re-runs just the test later.

## The hooks (what they do)

All four are plain Node >= 22 ES modules without dependencies, tested in `scripts/software-factory-hooks.test.mjs`.
They live in the **project**, not in the plugin: the plugin ships no hooks because hooks would fire in every
session of every project. The guard rails are also not configurable from `factory.json`, and `guard-edits` and
`guard-bash` ask before anyone edits the policy files (see below), so an agent cannot silently switch them off.
The hook commands run through Git Bash on Windows (see the requirement at the top); `install-hooks.mjs` proves it.

| Hook | Event / matcher | Behaviour |
|---|---|---|
| `guard-bash.mjs` | PreToolUse `Bash\|PowerShell` | `ask` for: push (and its plumbing: `send-pack`, `http-push`, `remote-https/http`, also as `git-send-pack`), force pushes, tags, `reset --hard`, `clean`, rebase, `checkout .`/`restore .`, `stash drop/clear`, `git add -A/./*` and `git commit -a/--all` (may include `.env*`), git alias/hook config; `gh` writes (`pr create/comment/edit/ready/close/merge/reopen/review`, `issue` writes, `release`, `workflow run`, `run rerun/cancel`, `secret`, `variable`, `repo` changes, `api` with a non-GET method, fields, `--input` or `graphql`; `-R/--repo/-H` values are skipped when parsing); terraform (except fmt/validate/init -backend=false); cloud CLIs (only `aws sts get-caller-identity`, `aws s3 ls` and describe/list/get, `az account show`, `gcloud config list` are free); DB clients against non-localhost, including a remote `PGHOST`/`PGSERVICE`/`MYSQL_HOST`/`DATABASE_URL` assignment; deploy and release tools (vercel, railway, fly, kubectl, helm, docker push, npm/pnpm/yarn publish, pulumi, cdk, supabase, prisma migrate deploy, alembic, netlify); `curl`/`wget` that send data to non-localhost (`curl -G` is a GET); writes to policy files (see `guard-edits`) by redirect, `tee`, `sed -i`, `rm`, `cp`, `mv`, `Set-Content`..., also through `//`, `/./`, `a/..`, globs (`.claude/*`, `.cl*`), quoted paths in code (`fs.rmSync('.claude')`) and after `cd .claude`; exporting `HUSKY`, `SKIP`, `LEFTHOOK` or `GIT_CONFIG_*` (`export`, `declare`, `setx`, `$env:`, `SetEnvironmentVariable`); commands it cannot analyse (`eval`, `alias`, a variable as command word, a shell reading stdin or running `$(...)`, backticks, `$VAR` or `<(...)`, `iex`/`Invoke-Expression` fed by the pipeline, `node -e`/`python -c` that spawn processes). `deny` for adding/committing `.env*` (except `.env.example`), for copying, moving, linking or redirecting a `.env*` file in a chain that also runs `git add`, `git commit -a`/with paths or `git stash`, `--no-verify` and its abbreviations, `-c core.hooksPath`, `HUSKY=0`/`SKIP=`/`GIT_CONFIG_COUNT|KEY_n|VALUE_n|PARAMETERS=` in front of git commit/push. Understands chains, quotes, subshells, heredocs fed to shells, `bash -c`, `cmd /c`, `pwsh -Command`, `Invoke-Command`/`Start-Job` script blocks, `find -exec`, `docker exec` and prefixes such as `env`, `sudo`, `nice`, `xargs`, `npx`, `npm exec`, `wsl`, `watch`, `parallel`, `busybox`. Read-only commands (`find` without `-exec/-delete`, `tree`, `awk`, `sort`, `jq`, `prettier --check`, `cd`, ...) do not trigger the policy-path rule unless they redirect into a policy file. |
| `guard-edits.mjs` | PreToolUse `Edit\|Write\|MultiEdit\|NotebookEdit` | `ask` when the target is under `.claude/`, `.github/workflows/` or `.git/hooks/`, is `CODEOWNERS` or `.gitleaksignore`, or is a `.env*` file (not `.env.example`). |
| `post-pr-create.mjs` | PostToolUse `Bash\|PowerShell` | After a successful `gh pr create` (URL on `github.com` or `$GH_HOST` only): removes `pr.removeReviewers`, adds `pr.humanReviewers` and `pr.labels` with `gh pr edit`. Never fails the tool call. |
| `session-start.mjs` | SessionStart | Context reminder to restart the PR watcher and review loop and list pendings. Only well-formed `owner/name` repos from `factory.json` are interpolated. Starts no processes. |
| `install-hooks.mjs` | not a hook | Installer + smoke test described above. Run it from `<template>`; it is not copied into projects. It tolerates a UTF-8 BOM in `settings.json` and keeps the file's BOM state when it writes. |
| `validate-factory.mjs` | not a hook | `node <template>/_claude/hooks/validate-factory.mjs <project-dir>/.claude/factory.json`: validates the config against `factory.schema.json` (exit 0 valid, 1 invalid, 2 unreadable). Run it from `<template>`; it is not copied. |

**Best effort, not a sandbox.** The hooks are a safety net that catches the usual ways of running these commands;
the real controls are the owner's approval of each exact command and branch protection on the remote.
What they do **not** cover:
- reading secrets (`cat .env`, `printenv`);
- running a script or program that itself pushes, deploys or writes policy files (`bash deploy.sh`, `make release`, `npm run deploy`, a Node/Python file that spawns `git push`);
- a `.env*` copy that is staged in a **different** Bash call than the copy (the chain rule only sees one command), `.env` content smuggled through variables or archives (`tar`, `zip`), and `git add` of a path that is a symlink or hard link to a `.env*` file made earlier;
- an environment variable exported in an earlier call that is not on the hook/DB lists, and `cd` into a policy directory in an earlier call (the `cd` rule only follows one command);
- tools not in the lists above, wrappers not listed (`ssh host 'git push'`, `kubectl exec ... -- git push` is asked only as a kubectl write), obfuscated strings built at run time, and anything done outside the Claude Code session.

Keep secrets out of the working tree and rely on branch protection.

## Updating

The plugin replaces this folder on update. Projects already scaffolded keep their copies; improvements
come back through the project retro (`retro/retro-template.md`, section "Propuestas de mejora a la plantilla").
