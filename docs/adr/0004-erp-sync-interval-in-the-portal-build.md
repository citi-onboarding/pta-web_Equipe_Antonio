---
title: ADR-0004
status: accepted
date: 2026-11-29
owners: [AlamGuilherme, Antonio]
tags: [erp-sync, configuration, deployment]
supersedes: null
superseded_by: null
---

# 0004: The portal build carries the ERP sync interval

## Context

S1-14 shows, in the portal header, when the last ERP synchronization succeeded, and highlights the badge when the data is late. The rounds are started by the Supabase Cron of the back end (`pta-back_Equipe-Antonio`), not by the portal, and `GET /api/v1/erp-sync/status` reports the last success but not the schedule.

The S1-14 card asked for a highlight once the last success is more than one hour old. With the Cron running every hour, that limit equals the interval itself: every healthy round crossed it a few minutes before the next one finished, so the warning lit every hour while nothing was wrong (first review of PR #7). The schedule is also expected to change: 30 minutes is planned once the ERP quota is confirmed.

## Decision

- The portal reads the scheduler interval from the build variable `VITE_ERP_SYNC_INTERVAL_MINUTES`: whole minutes from 1 to 1440, default 60. It is baked into the bundle, so a new value needs a portal rebuild.
- A round is late when the last success is older than the interval plus 15 minutes. The 15 minutes cover a round of up to 4.5 minutes and the delay of the Cron trigger and of the Railway API. With 60 the limit is 75 minutes; with 30 it is 45.
- The badge turns yellow only after a status request made past that limit answers, with data or with an error. An answer obtained before the limit, such as one cached while the tab was hidden, never turns it yellow.
- The variable must never be lower than the real Cron interval. When the Cron gets faster (60 to 30), change the Cron first, then set the variable and rebuild the portal. When it gets slower, set the variable and rebuild first, then change the Cron. A portal at 30 with an hourly Cron shows a false warning for 15 minutes of every hour.
- Decided by Antonio on 2026-11-29, in the review of PR #7 (option D+B), replacing the one-hour limit of the S1-14 card.

## Consequences

### Positive

- Healthy rounds never show the warning, whatever the schedule.
- The warning means one thing: a round that should have finished did not (it failed, stalled, or the scheduler stopped).
- Changing the schedule needs no code change in the portal.

### Negative

- The web build and the back-end Cron are coupled by hand, across two services. A wrong order or a forgotten rebuild gives false warnings or late warnings. The deploy guide and `docs/changes/erp-sync-status.md` carry the steps.
- With the default of 60, the warning appears 75 minutes after the last success, later than the "within one hour" of the card.
- The limit compares the server timestamp with the browser clock; a browser clock more than 15 minutes ahead shows a false warning.
- An empty or invalid value fails the environment check when the portal loads, not during the build, so the portal does not open. Validating `VITE_*` variables in the build is a Sprint 2 item.

## Alternatives considered

### Keep a fixed one-hour limit

Rejected: with an hourly Cron the warning lights on every healthy round, so people learn to ignore it.

### Have the API report the interval or the next expected round

Deferred: it removes the manual coupling but needs a change to the back-end contract and its scheduler. It can replace this variable in a later sprint.

### Hard-code the interval in the portal

Rejected: the planned move to 30 minutes would need a code change and a review only to change a number.

## References

- [OpenSpec design](../../openspec/changes/archive/2026-12-05-erp-sync-status/design.md)
- [ERP sync status specification](../../openspec/changes/archive/2026-12-05-erp-sync-status/specs/erp-sync-status/spec.md)
- [S1-14 change summary](../changes/erp-sync-status.md)
