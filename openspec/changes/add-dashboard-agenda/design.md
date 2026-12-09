## Context

See proposal.md for the motivation. The dashboard (`src/app/routes/dashboard-page.tsx`, B1) already reads the weekly revenue, the overdue list and the monthly series through `useSalesDashboardSource`. Contracts (`src/features/contracts`) and the finance queue (`src/features/orders`) are separate features with their own sources and query options; a feature must not import another, so anything that joins them lives in `src/app`. The API gives contracts to MANAGER only, the finance queue to FINANCE and MANAGER, and the overdue list to every role but the admin (a seller gets only their portfolio). Nothing in the API stores a "handled" mark or a seller's phone number.

## Goals / Non-Goals

**Goals:**

- One pure function, tested without React, decides which matters exist and their order.
- No role ever requests a route that answers it `403`; the role decides the requests before any is sent.
- Counters reuse the pages' query keys, so a page and its counter never disagree and no request is added when the page is open.

**Non-Goals:**

- Churn risk anywhere (S3-05, #47). The ordering leaves room for it: a `risco alto` group would sit between "two signals" and "near deadline" when it arrives.
- Persisting `Já tratei`, sending messages, or choosing a WhatsApp recipient.

## Decisions

### The matters are a pure function in `src/app/dashboard/agenda.ts`

`rankAgenda({ contracts, overdue, queue })` returns every `AgendaMatter`, ordered, and `buildAgenda` its first five; the dashboard counts the ranked list before the cut, so the subtitle, the card and the summary say the total. Each matter carries the customer, the seller when known and its signals; `matterSentences`, `talkMessage` and `weeklySummaryText` turn data into Portuguese text. They take already parsed API types, so the Zod boundary stays in each feature. Alternative: a hook that builds the list while rendering. Rejected: the grouping and ordering rules are the part most likely to be wrong and are easiest to test as data in, data out.

**Order.** Passed notice deadline, two or more signals, near notice deadline, waiting orders, overdue. The plan lists "prazo vencido, dois sinais, risco alto, atraso" and does not place the near deadline; a near deadline turns into a passed one (and into an automatic renewal) on a known day, so it goes before overdue receivables, which are already late. Waiting orders come before plain overdue customers: only finance has them, and with them after the overdue list, six or more overdue customers pushed every waiting order out of the five (review of #55). The manager has no queue, so the manager's order is unchanged. Inside a group, the longer delay, then the earlier deadline, then the older order, then the name (pt-BR collation), so the list is stable.

**Grouping.** One contract signal per customer (a passed deadline before a near one, then the earlier deadline) and one queue signal for all of a customer's orders. `<n> sinais ligados` counts kinds of signal, so two waiting orders of one customer never read as two signals.

### Requests by role, decided before rendering

`DashboardPage` receives the role from the router. A manager's contracts query and finance's queue query are created with `enabled` false for the other role, so the request never leaves the browser. A source joins the matters only when its kind (`example` or `api`) equals the dashboard's, so a sample contract never appears among real figures, nor a real one under the sample notice. With the build settings used today (all `example` in sample builds, all `api` in production) every source joins.

### All or nothing for the matters

A partial list would print a wrong `N assuntos` and could hide the most urgent customer, so the card shows an error with `Tentar de novo` until every source of the role has answered, and the subtitle waits for the same. `Tentar de novo` refetches only the failed queries.

### `Já tratei` is component state

It is a `Set` of customer codes in the page's state, so it goes away with the page, on reload and on sign-out (the sign-out already unmounts the page and clears the query cache, ADR-0003). Alternatives: `sessionStorage` (survives reload, but D4 says only page memory) or the query cache (would need clearing rules). Rejected.

### `Falar com` is a link, not `window.open`

The window holds an `<a href="https://wa.me/?text=…" target="_blank" rel="noopener noreferrer">`, rebuilt from the edited text. A real link works with the keyboard, middle click and screen readers, and is never blocked as a pop-up. The first text names only the company and the subject: the address of an external service can end up in its logs and in browser history.

### Clipboard with an announced result

`navigator.clipboard.writeText` is the only copy path (no `execCommand`). The result goes to a `role="status"` line on success and a `role="alert"` line on failure, inside the window.

### Counters reuse the page queries

`PortalMenu` calls `overdueCustomersQueryOptions(source, "own")` for a seller and `financeQueueQueryOptions(ordersSource)` for finance and the manager, with `enabled` false for every other role. `NavigationLink` takes an optional count and its words; the number is `aria-hidden` and the words are visually hidden, so the name reads once. Zero, loading and failure show nothing.

### Error reports keep only safe fields

`report-error.ts` turns any thrown value into `{ name, message, status?, code? }` before calling the console. An `ApiError` gets a fixed message (its own message can be the API's `message` member) and a code read from the body's `reason`, `code` or `type` only when it is a short identifier. The URL is left out: a search address can hold a CNPJ.

### Visual pieces and tokens

Shared components: `Card`, `Button` (`primary`, `secondary`, `success` for a pressed `Já tratei`), `StatusChip` (`bad` for `Em atraso` and a passed deadline through `SituationChip`, `warn` for a near deadline and `Na fila do financeiro`, `ok` for `Tratado`), `Modal`, `PageHeading` (`action` slot), `NavigationLink`. Tokens: `azul`, `line`, `line-forte`, `ink`, `ink-muted`, `surface-raised`; the fade uses a mask, no color. A new `copy` icon follows the existing 24-unit stroke icons. One filled blue button per window (`Copiar resumo`, `Abrir no WhatsApp`); the page keeps `Resumo da semana` as the prototype's filled button beside the chart's own controls (a known conflict with the skill, listed in the pull request).

## Risks / Trade-offs

- [`Ver ficha` in sample mode opens a record the sample customer source does not have] → The link is right for real data; sample dashboards and sample customers were invented separately. Noted in the pull request.
- [A seller field holds whatever the ERP copies, sometimes a code] → The portal shows it as given in `Falar com <seller>`; it never builds a first name.
- [The finance queue is fresh for zero seconds, so the counter refetches when the queue page mounts] → Same as the page alone; one request per visit.
- [A busy office shares one IP for the API's 100 requests per minute] → The dashboard adds one request per visit; the menu adds one per sign-in for counting roles.

## Migration Plan

No migration. Rollback is a revert of the pull request; no data or setting changes.

## Open Questions

None that changes what is built. The position of the near-deadline group and of waiting orders is a default (see Decisions) that the manager can change later.
