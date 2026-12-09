# Contributing

Thank you for improving the Vite boilerplate. Keep changes reusable, focused, and independent of product-specific assumptions.

## Requirements

- Node.js 22 (22.12 or a later 22.x; `.nvmrc` holds the line)
- pnpm 12 or later (enable it with `corepack enable`)
- Git
- Chromium installed through Playwright for end-to-end tests
- Docker when changing container behavior

## Package manager

This repository uses pnpm, pinned in the `packageManager` field. Run
`corepack enable` once; Corepack then resolves the exact pinned version, so
there is no global pnpm to keep in sync. The `preinstall` script refuses any
other package manager, and `pnpm-lock.yaml` is the only lockfile.

Project-level pnpm settings live in `pnpm-workspace.yaml`, not in
`package.json`. Dependency build scripts are disabled by default: when an
install reports ignored build scripts, decide case by case with
`pnpm approve-builds` and leave a comment saying why each one is allowed or
denied.

## Local setup

Clone the repository and install the locked dependencies:

```bash
git clone https://github.com/gabrielrlc/vite-boilerplate.git
cd vite-boilerplate
pnpm install --frozen-lockfile
cp .env.example .env.local
```

Start development with:

```bash
pnpm dev
```

Do not run `pnpm init:project` when contributing to the boilerplate itself. That command is intended for repositories created from this template.

## Agent skills

The development flow is available as agent skills, which run the same steps and
read this repository's own rules instead of restating them: `citi-playbook`
routes, `citi-task-spec` bounds the demand, `openspec-propose` creates the
planning artifacts, `citi-tdd-cycle` implements, `citi-verify-scope` runs the
right gates, `citi-close-change` writes the change summary and evaluates the
ADR, `citi-review-change` reviews, `citi-prepare-pr` writes the pull request,
and `openspec-archive-change` archives. They work in Claude Code (`/name`) and
in Codex (`$name`).

The skills live in `.agents/skills/`; `.claude/skills/` mirrors them for Claude
Code. After editing one, run `pnpm skills:sync`. When regenerating the
OpenSpec skills, always pass both targets — the selection is stored in a global
profile, so omitting one produces a different tree for the next person:

```bash
pnpm exec openspec init --tools claude,codex
```

`pnpm skills:check` verifies that both agents can discover every skill; it is
part of `pnpm verify`.

## Branches and commits

Create a focused branch from `develop` and open the pull request against `develop`. Keep commits small enough to review and use an imperative commit subject that explains the outcome.

Do not mix formatting-only changes, dependency upgrades, and unrelated product behavior in the same pull request.

## Architecture

Dependencies flow in one direction:

```text
src/app → src/features → src/shared
```

- Compose routes and features in `src/app`.
- Keep business capabilities isolated under `src/features`.
- Put only domain-independent infrastructure and primitives in `src/shared`.
- Import concrete files directly; do not create barrel `index.ts` files.
- Use kebab-case for new files and folders.
- Validate external data with Zod at the boundary where it enters the application.

Read `docs/architecture.md` and `docs/boilerplate-guide.md` before changing a shared convention.

## Tests

Place feature tests in the feature's `__tests__` folder. Keep shared-library tests next to the implementation. Use root `tests/` only for repository architecture, generators, and other boilerplate tooling.

Use injected `fetch` implementations for API transport tests and MSW for feature-level HTTP integration tests.

Run the narrowest relevant test while developing. Before opening a pull request, run:

```bash
pnpm format:check
pnpm verify
pnpm test:coverage
pnpm build
```

Run `pnpm test:e2e` for UI, routing, accessibility, or static-delivery changes. Build and start the Docker image when changing `Dockerfile`, `nginx.conf`, or the health file. CI runs the same browser tests on every pull request and keeps the report only when they fail.

## Documentation and environment changes

Update `.env.example` whenever a variable is added, renamed, or removed. Never commit real credentials or local `.env*` files.

Update README and focused guides when behavior or contributor workflows change. Repository documentation remains in English except for the intentional Portuguese guide at `docs/boilerplate-guide.md`.

Record consequential, durable technical decisions in `docs/adr/` using the provided template.

## Pull requests

Complete the pull request template with:

- A concise problem and solution summary
- Test evidence
- Screenshots for visual changes
- Compatibility, migration, and rollback considerations

Keep generated files, lockfile changes, and documentation synchronized with the implementation. CI must pass before merge.

## Team conventions (PTA Tech 26.2 · DistriLux · Equipe Antonio)

This repository is one of three that together form the DistriLux order portal:

| Repository                  | What it is                                                                    |
| --------------------------- | ----------------------------------------------------------------------------- |
| `pta-back_Equipe-Antonio`   | The API. The only part that talks to the ERP, the database, and the AI model. |
| `pta-web_Equipe_Antonio`    | The portal used by sellers, the sales manager, finance, and the admin.        |
| `pta-mobile-Equipe-Antonio` | The sales manager's app.                                                      |

Tasks live in DocuData (project "Portal de Pedidos - Grupo Antonio"). Each task
has an ID such as `S1-04` (sprint 1, task 4), an owner, a reviewer, and a
checklist.

### Branches

- `main` is what is deployed for DistriLux. It receives `develop` only at the
  weekly release (Thursday) and at the sprint close (Friday), through a pull
  request opened by the project manager.
- `develop` is the daily integration branch. Every branch starts from an
  up-to-date `develop` and returns to it through a pull request.
- Name branches `<type>/s<sprint>-<task>-<short-summary>`, in lowercase and
  without accents. Types: `feat` (feature), `fix` (bug fix), `chore`
  (configuration, data analysis), `docs`, and `test`. Example:
  `feat/s1-04-tela-entrar`.
- When a task touches more than one repository, use the same branch name in
  every repository it touches.

```bash
git switch develop && git pull
git switch -c feat/s1-04-tela-entrar
```

### Commits

Use Conventional Commits in English, with a subject that explains the outcome:
`feat(auth): add login route`, `test(auth): cover wrong password`,
`chore: add eas build profile`.

Keep commits small, with a clear message and the DocuData task ID as
`[task:SX-YY]` in the subject: `feat(auth): add login route [task:S1-01]`.
The tag links the commit to its task and to the quality score the AI gives
each commit, which weighs complexity, documentation and message, naming,
error handling, and tests.

### Pull requests

- Base branch: `develop`.
- Title: the task ID, the DocuData title, and the repository, for example
  `S1-04 · Tela Entrar do portal (web)`.
- Body: the repository's pull request template (`/citi-prepare-pr` fills it in),
  plus the link to the sibling pull request when the task touches another
  repository.
- A pull request merges only with one approval from the reviewer named in the
  task and a green CI run. Prefer "Squash and merge".
- The squash commit is the only one that reaches `develop`, so its title must
  carry `[task:SX-YY]` too. GitHub fills it from the pull request title; add
  the tag before confirming the merge, for example
  `S1-04 · Tela Entrar do portal (web) [task:S1-04] (#5)`.

### Workflow for code tasks

`/citi-task-spec` → `/openspec-propose` → `/citi-tdd-cycle` →
`/citi-verify-scope` → `/citi-close-change` → `/citi-review-change` →
`/citi-prepare-pr` → `/openspec-archive-change`.

If your AI tool does not run skills, open `.agents/skills/<name>/SKILL.md` and
follow it as a checklist. Data-analysis tasks do not change product behavior:
they skip OpenSpec and go straight to a reviewed pull request.

### Contract between the repositories

- The API changes first; the screens consume what is already merged. The
  contract is the API's generated `openapi.json` (Swagger at `/docs`).
- Routes live under `/api/v1/...`. The web and the app send the session token
  in the `Authorization` header.
- The web and the app never call the ERP or the AI model. Keys live only in the
  API's environment variables, never in `VITE_*` or `EXPO_PUBLIC_*` values,
  never in the repository, and never in chat groups.

### Domain names in code

| Business term (pt-BR)     | In code                                         |
| ------------------------- | ----------------------------------------------- |
| Cliente                   | `Customer` / `customers`                        |
| Produto                   | `Product` / `products`                          |
| Título (parcela)          | `Receivable` / `receivables`                    |
| Pedido                    | `Order` / `orders`                              |
| Usuário                   | `User` / `users`                                |
| Papel                     | `Role`: `SELLER`, `MANAGER`, `FINANCE`, `ADMIN` |
| Execução da sincronização | `SyncRun`                                       |

User-facing URLs and copy stay in Brazilian Portuguese (`/entrar`,
`/clientes`). Code, file names, tests, commits, OpenSpec artifacts, and pull
request bodies stay in English. Conversations and DocuData stay in Portuguese.
