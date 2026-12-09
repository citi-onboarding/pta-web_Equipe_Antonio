---
change_id: add-dashboard-agenda
date: 2026-12-08
status: in-progress
owners: [Squad 08]
tags: [sales-dashboard, portal-navigation, orders, accessibility, ci]
related_adrs: []
openspec_change: openspec/changes/archive/2026-12-08-add-dashboard-agenda/
---

# S2-27 Weekly matters, summary and menu counts on the portal

## Objective

Give the manager and finance, on `/painel`, the few customers that need a
conversation this week, a summary they can paste for the board, and a count
of the waiting work beside the menu entries, without inventing data or asking
any route the role may not read.

## Change made

- `src/app/dashboard/agenda.ts` builds the matters as a pure function:
  contracts (manager only), overdue customers and the finance queue (finance
  only) are grouped by customer code and ordered (passed notice deadline, two
  or more signals, near deadline, waiting orders, overdue). `rankAgenda`
  keeps every matter, so the page counts them all; the dashboard lists the
  first five (`buildAgenda`). The
  same module writes the sentences, the `Falar com` message and the WhatsApp
  link; `weekly-summary.ts` writes the summary text.
- `use-dashboard-agenda.ts` reads only the sources of the role and joins a
  source only when its kind (`example` or `api`) matches the dashboard's.
  Any failure shows one error with `Tentar de novo`, which refetches only the
  failed queries. `Já tratei` is page state only.
- `agenda-panel.tsx` draws the card (two matters, faded when more follow) and
  the window (every matter with `Falar com`, `Já tratei`, `Ver ficha`);
  `message-windows.tsx` holds `Mensagem para <seller>` and `Resumo da
semana`. `DashboardPage` takes the role from the router.
- The menu counts a seller's own overdue customers and, for finance and the
  manager, the orders waiting for finance, with the same cached queries as
  those pages (`use-menu-counts.ts`). `NavigationLink` shows the number as
  decoration and adds its words to the link's name in parentheses.
- Leftovers: the sign-in card shadow is the `--sombra-entrar` token; cut card
  lists fade (`.ui-fade-cut`); a band with a negative first quartile is drawn
  from its own limits; console error reports keep no response content
  (`describeError`); Node.js 22 is pinned in `.nvmrc`, `engines` and CI.
- Tests: fixed 50 ms waits in `order-flow` and `customers-page` became
  conditions; E2E specs reach controls with Tab (`e2e/keyboard.ts`); the
  order editor waits for `aria-busy` to clear; CI gained a Chromium job.

## Resulting behavior

- A manager sees contracts with a passed or near notice deadline and overdue
  customers; finance sees overdue customers and waiting orders and never
  requests contracts. Neither role gets a 403.
- The heading says `N assuntos pedem a sua atenção.`, counting every matter
  (listed or not) minus the listed ones marked `Já tratei`, and nothing when
  there are none, while loading or after a failure. With more than five
  matters, the card and the window add `Os 5 mais urgentes de N assuntos.`,
  and the summary says the total.
- For finance, waiting orders come before plain overdue customers, so a long
  overdue list never hides the queue.
- `Falar com <seller>` opens an editable text that names only the company and
  the subject, and a link to `https://wa.me/?text=…` with no number, opened in
  a new tab with `noopener noreferrer`. The portal sends nothing.
- `Resumo da semana` opens an editable text built from the selected week, the
  overdue list and the matters; `Copiar resumo` announces success, or asks to
  copy by hand when the browser refuses.
- The menu shows `Clientes em atraso (2 clientes)` for a seller and
  `Fila do financeiro (3 pedidos aguardando)` for finance and the manager;
  zero, loading, failure and sample data show no number.

## Impact

- New requests: `GET /api/v1/contracts` on the manager's dashboard and
  `GET /api/v1/finance-queue` on finance's dashboard and, for both roles, on
  every page for the menu count (cached, the queue's own staleness).
- `NavigationLink` uses the new `aria-current-page` variant from
  `globals.css`; the look of the open page is unchanged.
- CI takes longer: the browser job builds and runs every spec in Chromium.

## Validations executed

See the pull request for the commands and their results: `pnpm format:check`,
`pnpm verify` (typecheck, lint, unit tests, `openspec validate --strict`),
`pnpm test:coverage`, `pnpm build`, `pnpm test:e2e` in three blocks,
`playwright test e2e/order-editor.spec.ts --repeat-each 5` and the CI run.

## Related artifacts

- Proposal: [openspec/changes/archive/2026-12-08-add-dashboard-agenda/proposal.md](../../openspec/changes/archive/2026-12-08-add-dashboard-agenda/proposal.md)
- Specs: `sales-dashboard`, `portal-navigation` and `orders` deltas in
  [openspec/changes/archive/2026-12-08-add-dashboard-agenda/specs/](../../openspec/changes/archive/2026-12-08-add-dashboard-agenda/specs/)
- Design: [openspec/changes/archive/2026-12-08-add-dashboard-agenda/design.md](../../openspec/changes/archive/2026-12-08-add-dashboard-agenda/design.md)
- Tasks: [openspec/changes/archive/2026-12-08-add-dashboard-agenda/tasks.md](../../openspec/changes/archive/2026-12-08-add-dashboard-agenda/tasks.md)
- ADRs: not applicable.

## Usage

Open `/painel` as a manager or finance. No configuration: the matters follow
`VITE_SALES_DASHBOARD_SOURCE`, `VITE_CONTRACTS_SOURCE` and the orders source.

## Implementation notes

- The risk part of the plan's B3 is out of this change.
- In sample mode the dashboard's customer codes do not exist in the sample
  customer lookup, so `Ver ficha` does not find those sample customers.
- The seller is shown as the API gives it; in the finance queue it can be a
  seller code.
- `Já tratei` is lost on reload by design: the API stores no such mark.
