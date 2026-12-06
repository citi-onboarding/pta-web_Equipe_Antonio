---
change_id: add-history-load-report
date: 2026-12-04
status: in-progress
owners: [Kaio]
tags: [history, admin, report]
related_adrs: []
openspec_change: openspec/changes/archive/2026-12-05-add-history-load-report/
---

# History load report page

## Objective

Replace the title-only "Carga do histórico" page with the administrator's report of the latest completed history load: per-file counts, problem types and the filterable list of corrected, discarded and pending lines (task S2-11, RN-16).

## Change made

- New feature `src/features/history-load/`:
  - Zod schemas mirroring the back S2-11 routes;
  - API functions using the injected `ApiClient`;
  - an `example | api` source;
  - fictitious sample data, filtered and paged in memory;
  - Portuguese labels of actions and reason codes;
  - query options keyed by source, file, type and page;
  - components for the summary, the filters with the table and pagination, and the states.
- `src/app/history-load-source.ts` chooses the source from `VITE_HISTORY_LOAD_SOURCE` (default `example`). `src/app/routes/history-import-page.tsx` composes the page.
- `VITE_HISTORY_LOAD_SOURCE` added to the environment schema, `.env.example`, `README.md`, the `Dockerfile` build args and the Playwright preview environment.
- Visual: `PageHeading`, `Card`, `Button` (secondary, small) and the DistriLux token utilities (`surface`, `ink`, `ink-muted`, `line`, `line-forte`, `font-display`). The action is always written as text. The status is never shown by color, and there is no status chip.

## Resulting behavior

- An ADMIN sees:
  - the time of the last completed load (Recife time);
  - one card per file with "Lidas", "Corrigidas", "Descartadas" and "Pendentes" (Brazilian thousands separators);
  - the problem types with action and number of lines.
- The list shows file, line, action ("Corrigida", "Descartada", "Pendente") and type. It has file and type filters ("Todos os arquivos", "Todos os tipos"), "Anterior"/"Próxima" with "Página X de Y" and the line total.
- Changing a filter returns to page 1 and shows "Carregando…" without the previous lines.
- Changing the page moves focus to the heading of the lines section, because the pagination leaves the screen while the new page loads.
- A page after the first one that comes back empty shows "Esta página não tem mais linhas." with "Voltar à primeira página", keeping the filters.
- Two identical entries are both shown.
- Without a load: "A carga ainda não rodou." When the filters match nothing: "Nenhuma linha com esses filtros."
- When a request fails or the body is invalid, the page shows "Não foi possível carregar os dados." with "Tentar novamente", never sample figures or zeros. The summary and the list fail separately.
- With `example`, the page shows the sample-data notice and sends no request.
- Other roles that type `/carga-do-historico` see "Você não tem acesso a esta página", and no request is sent.

## Impact

- Consumes the back S2-11 routes (`openapi.json` on the back branch `feat/s2-11-relatorio-carga`). Production keeps sample data until the back is merged and deployed and `VITE_HISTORY_LOAD_SOURCE=api` is set on Vercel (Antonio).
- Decision D1 (Kaio, 2026-12-04; accepted by Antonio on 2026-12-04): no original field values of a line are shown, because the API does not return them.

## Validations executed

On 2026-12-04, Node 22.23.2, pnpm 12.5.1:

- `pnpm format:check`: all files formatted.
- `pnpm verify`: typecheck, lint, `Test Files 70 passed`, `Tests 848 passed (848)`, OpenSpec `12 passed`, skills.
- `pnpm test:coverage --maxWorkers=4`:
  - result: `Tests 848 passed`, 98.18% lines;
  - two earlier full runs under machine load timed out in untouched files (`order-flow`, `customers-page`, `session-dashboard-isolation`);
  - those files pass on their own with coverage (64/64).
- `pnpm build`: built.
- `pnpm test:e2e`: `155 passed (3.3m)`, including `e2e/history-load.spec.ts` (6: axe, 390 px without horizontal scroll, light and dark, keyboard filter, seller denied).
- `openspec validate add-history-load-report --strict`: valid.

After the review fixes of pull request 31, same day, Node 22.23.5:

- `pnpm format:check`: all files formatted.
- `pnpm verify`: `Test Files 70 passed`, `Tests 853 passed (853)`, OpenSpec `12 passed`.
- `pnpm test:coverage` (`VITEST_MAX_WORKERS=2`): `Tests 853 passed`, 98.28% lines.
- `pnpm build`: built.
- `pnpm test:e2e`: `155 passed (4.2m)`.
- A temporary browser spec, not committed, confirmed that Enter on "Próxima" leaves focus on the lines heading with a visible ring.
- Red, Green and Refactor output: [tdd-evidence](../../openspec/changes/archive/2026-12-05-add-history-load-report/tdd-evidence.md).

## Related artifacts

- [Proposal](../../openspec/changes/archive/2026-12-05-add-history-load-report/proposal.md), [design](../../openspec/changes/archive/2026-12-05-add-history-load-report/design.md), [tasks](../../openspec/changes/archive/2026-12-05-add-history-load-report/tasks.md), [spec](../../openspec/changes/archive/2026-12-05-add-history-load-report/specs/history-load/spec.md).
- ADR evaluation: no ADR. It is a local, reversible page that follows the S1-17 source-switch pattern.

## Usage

Build with `VITE_HISTORY_LOAD_SOURCE=api` to read the API; the default `example` shows labelled samples. Open "Carga do histórico" from the ADMIN menu.

## Implementation notes

- The loading, error and sample-data states repeat the sales-dashboard ones, because a feature cannot import another feature. Promoting them to `src/shared` is a later refactor.
- The table uses automatic layout so that its minimum width fits 390 px. A fixed layout overflowed with "Descartada" and "correspondência".
