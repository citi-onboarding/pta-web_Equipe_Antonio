---
change_id: redesign-dashboard-overview
date: 2026-12-08
status: in-progress
owners: [AntonioNetoG]
tags: [sales-dashboard, ui]
related_adrs: []
openspec_change: openspec/changes/archive/2026-12-08-redesign-dashboard-overview/
---

# One-page sales dashboard

## Objective

Bring `/painel` to the approved prototype (plan B1): one page with the weekly
chart, two indicators, the week details in windows and the monthly evolution,
showing only figures the API returns.

## Change made

- The three tabs, the week arrows and the weekly cards are gone. The page shows
  the Recife date and a greeting without a name, the sample notice, the chart
  `Faturamento semana a semana`, the indicators, `Detalhes da semana`
  (`Análise de vendas` and `Clientes em atraso`) and `Evolução mensal`.
- `useWeeklyChart` sends seven `weekly-revenue` requests per window (the newest
  week and the weeks 2, 4, …, 12 before it) and reads each odd week from the
  previous total of the answer after it. `weekSlots` turns the answers into
  thirteen slots: a week answered `not_covered`, the week before it and the
  odd week read after it have no bar, so a week without data is never a zero.
  A failed request removes its week and the week read from it.
- `normalBand` is the inclusive first to third quartile of the twelve weeks
  before the newest, rounded to cents, and is hidden when any of them is
  missing. Bars are coloured below, within or above the band; the revenue
  indicator says `Abaixo do normal`, `Dentro do normal` or `Acima do normal`.
- `Semanas anteriores` and `Semanas seguintes` move the window thirteen weeks.
  The older arrow is available only when the whole window answered with figures.
- The selected week keeps its own query key: even weeks reuse the chart's
  answers, an odd week costs one request. The newest week of the first window
  shares the request without `weekStart`.
- `Análise de vendas` and `Clientes em atraso` open in `Modal`, a native
  `<dialog>` that grows from its card with the Web Animations API only without
  reduced motion. The analysis filters only highlight a row: the API returns
  sellers and states as separate cuts.
- New colour tokens for the chart (`barra-*`, `faixa-normal`, `brilho-barra`),
  in light and both dark blocks. `Card` gained a heading level, a quiet title,
  an action slot and a ref.

## Resulting behavior

- Managers and finance see the same page and call only `weekly-revenue`,
  `overdue-customers` and `monthly-revenue`, all open to both roles.
- Nine requests per visit (seven weekly, overdue, monthly) and seven per window
  move, fresh for a minute in the query cache.
- In `example` mode the sample covers fourteen weeks; one step back shows only
  the first sample week.

## Impact

No API, route or permission change. The `Painel` menu label stays; the page's
level-1 heading is now the greeting, so tests that looked for the heading
`Painel` look for the greeting.

## Validations executed

Recorded in the pull request body, one command at a time: `pnpm format:check`,
`pnpm verify`, `pnpm test:coverage`, `pnpm build` and `pnpm test:e2e`.

## Related artifacts

- Proposal, design, tasks and spec delta in
  `openspec/changes/archive/2026-12-08-redesign-dashboard-overview/`.
- ADR: not needed; the decisions are local to the page and recorded in the
  change's `design.md`.

## Usage

Open `/painel` as a manager or finance user.

## Implementation notes

- Left out for lack of data or scope: the risk indicator (B2); the subtitle,
  agenda items, weekly summary and menu counters (B3); the first name in the
  greeting (the session has no name); the prototype's footnote about revenue
  without a seller (no field in the API); the toast (no action here confirms
  anything).
- A week whose total is negative (reversals) has a bar of no height, like a
  zero week; its name still reads the signed amount.
- jsdom has no `showModal`; the unit test setup adds a stand-in and Playwright
  covers the real dialog.
