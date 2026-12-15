# {{PROJECT_NAME}} — Project rules

> Generic Software Factory rules (Oficina Agéntica). Everything specific to this project
> lives ONLY in `## Project specifics` at the bottom and in `.claude/factory.json`.
> Keep this file in English. Reply to the owner in **Spanish**.

## Source of truth: what to read for each task

The kit in `docs/kit/` (versioned by PR) is the single source of truth. Notion or any other tool is only a mirror.
If code and kit disagree, fix one of them in the same PR. A doc that starts with a `No aplica — <motivo>` block
was decided not to apply to this project: do not fill it or follow it, and if the reason no longer holds, tell the owner. If something is not decided, **stop and ask**
(log it in `docs/kit/14-registro-de-pendientes.md`); never invent a business rule.

| Task | Read first | Then |
|---|---|---|
| Understand the product | `01-vision-y-alcance`, `12-glosario` | `08-historias-de-usuario` |
| Implement a story (HU) | the HU in `08`, the rules it cites (`BIZ-*`, `ING-*`, `SEC-*`, `DS-*`) | `11-estandares-de-codigo` |
| Change the API or the contract | `04-contrato-api`, `contracts/` | `07-seguridad` |
| Touch the database | `03-modelo-de-datos` | `07-seguridad` (isolation, PII) |
| Ingest data | `06-ingesta-de-datos` | `03`, `07` |
| Build UI or mobile screens | `15-diseno-y-ux` (tokens, components, states, copy) | `13-flujos`, `04` |
| Architecture or infra | `02-arquitectura-tecnica` (ADRs) | `10`, `11` |
| Branches, PRs, releases | `10-flujo-git-y-colaboracion`, `docs/checklists/` | `.claude/factory.json` |

## Non-negotiables

1. **Rule IDs everywhere.** Code, tests, commits and PRs cite the ID (`HU-*`, `BIZ-*`, `ING-*`, `SEC-*`, `DS-*`, `ADR-*`).
2. **Never, without the owner's explicit approval of the exact command:** `git push`, `gh pr merge|close`, `gh release`,
   `git tag`, `terraform` (anything beyond `fmt`, `validate`, `init -backend=false`), cloud CLIs (`aws`, `az`, `gcloud`),
   deploy CLIs, any command against a real database, reading or writing secrets, creating or committing `.env*`
   (only `.env.example` is versioned), `--no-verify`, force pushes, history rewrites on shared branches.
   The hooks in `.claude/hooks/` are a best-effort safety net, not a guarantee: they stop the usual ways of running these
   commands and ask before anyone edits the policy files (`.claude/`, CI workflows, git hooks, `CODEOWNERS`, `.gitleaksignore`),
   but they do not see everything (reading secrets such as `cat .env`, arbitrary scripts that push or deploy, tools they do not
   know). The real controls are the owner's approval of each exact command and branch protection on the remote. Never edit
   or bypass the hooks yourself, and never rely on them to decide what is allowed.
3. **Contract first.** When two parts talk to each other, the versioned contract (`openapi.json`, GraphQL schema or shared types)
   is the only interface. Every change runs breaking-change detection, carries the `contrato` label (plus `breaking` if it breaks)
   and needs approval from both sides. The contract version is assigned when the PR lands, not when the branch is created.
4. **Design before screens.** UI cites a component or token from `15-diseno-y-ux`; it does not invent styles.
5. **Infrastructure as code goes in its own PR**, never inside a business story, and gets the same review.
6. **Separate roles, independent verification.** The builder never approves its own work. **Lens** reviews the diff,
   **Vera** runs the full gate and returns evidence. **Unverified = blocking**: any "not verified" item stops the PR until it runs green.
7. **Lens + Vera approved before any PR is opened.** One branch per HU (isolated worktree), PRs under 400 lines,
   Conventional Commits with the HU id. Fixed-in-PR findings go in the PR's "Revisión" section; deferred findings become a GitHub issue.
8. **The owner merges.** Releases are merged with a merge commit, never squash. Reviews of other people's repos are published as comments, never approvals.
9. **Security by default:** validate every input at the boundary, authorize server-side per resource, no secrets in code, logs or bundles,
   least-privilege keys, structured logs without PII.
10. **Stay in the workspace.** Do not touch repositories the owner has not assigned to this project.
11. **Reply to the owner in Spanish**; code, comments, schemas and commits in English.

## Daily cycle of a story

1. Brief (HU, cited rules, isolated worktree, what NOT to touch) -> builder (`oficina:forge` / `oficina:nova` / `oficina:titan`).
2. Implement with tests; if the API shape changes, regenerate the contract in the same PR.
3. `oficina:lens` reviews. 4. `oficina:vera` runs lint, types, layers, tests, coverage, contract, `check_breaking`, gitleaks (and Checkov if IaC).
5. Only with both green: ask the owner to approve the exact push command, open the PR (the hook fixes reviewers per `factory.json`).
6. The owner merges.

## Project specifics

> Fill at kickoff (`/oficina:nuevo-proyecto`). Nothing here is shared across projects.

- **Name / goal:** {{PROJECT_NAME}} — [one line]
- **Size / type / profiles:** see `.claude/factory.json`
- **Owner and reviewers:** [who decides and who reviews]
- **Environments and domains:** [dev / staging / prod, which branch feeds each]
- **Quality commands:** [exact lint / type / test / build commands per repo]
- **Prefix for business rules:** `BIZ-[DOMAIN]-NN`
- **Client or company standards:** [links or annexes in `docs/kit/anexos/`]
- **Known traps:** [things that already bit this project]
