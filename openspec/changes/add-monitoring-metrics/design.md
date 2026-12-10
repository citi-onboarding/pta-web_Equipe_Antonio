## Context

The painel components (`QueryResult`, `LoadingState`, `NoDataState`, `ErrorState`, `SampleDataNotice`) live in `src/features/sales-dashboard/components/data-states.tsx`. A feature cannot import another feature (`app` → `features` → `shared`).

## Decisions

- **W-G1-1 Reuse in `app`.** The page `src/app/routes/monitoring-metrics-page.tsx` composes the painel states with the cards of `src/features/monitoring-metrics`. Moving them to `shared` is out of scope.
- **W-G1-2 Source switch.** The data source has its own build setting, `VITE_MONITORING_METRICS_SOURCE` (default `example`), like the contracts, triage, churn risk and notices screens, so the screen can stay on samples until back #60 is deployed while the dashboard reads the API, and each rolls back on its own.
- **W-G1-3** `dashboard-page.tsx` is not edited; the menu entry is the only shared navigation change.
- **W-A** Route `/metricas`, label `Métricas`, roles `MANAGER`, menu after `dashboard`.
- **W-B** Period: two selects (`De`, `Até`), default is the server's last closed month (no query on first load), the current month is selectable and marked `Mês em andamento`, at most 12 months, from 01/2025. A 400 shows `Período inválido.`.
- **W-C** `shareBasisPoints / 100`, pt-BR, up to 2 decimals. Null shows `Indisponível` and the reason text.
- **W-D** A null block shows `Sem medição neste mês` with `Medido desde <data>` or `Ainda sem medição`. Zero shows `0`.
- **W-E** Contacts: temporal association, never a cause.

## Risks

- Showing 0 for missing data: the Zod schema keeps nulls and tests assert the texts.
- A causal reading of contacts: fixed copy.
- A role leak: menu for the MANAGER only and the 403 state.
