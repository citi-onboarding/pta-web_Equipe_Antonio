## Context

`/usuarios` is already ADMIN-only and is the ADMIN landing page. `history-load` is the existing shape of an ADMIN screen with a sample mode. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:** a read-only list built from the existing pieces: `PageHeading`, `DataTable`, `SampleNotice`, `Button`.

**Non-Goals:** account management, and promoting shared state components.

## Decisions

- **Source chosen at build time, default `api`.** `VITE_USERS_SOURCE` follows orders rather than history-load (default `example`): the route ships with the task, and invented accounts must not look real by omission. Rejected: no sample mode, which would leave the screen unreviewable before the API is deployed.
- **Zod strips unknown keys** at the feature boundary, so nothing beyond the four fields reaches the cache. `email` is a plain string, as the API sends it.
- **Order comes from the API.** The portal does not sort again, so there is one ordering rule.
- **State components copied from `history-load`**, since a feature cannot import another. Rejected for now: moving them to `src/shared`, which touches other features.
- **Role labels live in the feature.** The account menu names areas (`Vendas`, `Gerência`); the list names roles, as the task asks.
- **Tokens:** only what the shared components already use, plus `text-ink-muted` for secondary text. The retry button is `secondary`; the screen has no primary action. No status color is involved.
- No ADR: ADR-0006 (401 ends the session) and ADR-0011 (timeout) already apply.

## Risks / Trade-offs

- [The variable is added to the schema but not read in `env.ts`] → a test stubs it and re-imports `env`.
- [The API is not deployed yet] → production shows the error state until it is; merge the API first.
- [Long e-mails break the phone layout] → `DataTable` cards wrap; one sample e-mail is very long.
- [`add-churn-risk-portal` MODIFIES the same `portal-navigation` requirement and is not archived] → this delta is based on its text; it must be archived before this change.
