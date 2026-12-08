## Context

See `proposal.md` and `specs/churn-risk/spec.md`. The S3-01 back branch at `be52d65` publishes the list and contact contracts, but the back `develop` has not yet merged them. The web already has a protected API client, a source switch pattern in `sales-dashboard`, query states, and a role guard on `/clientes-em-risco`.

## Goals / Non-Goals

**Goals:** Keep the web's interpretation of the S3-01 payload narrow, preserve server ownership of portfolio authorization, and make sample and provisional figures unambiguous.

**Non-Goals:** Scoring, importing, persistence of example contacts, a risk badge on customer detail, mobile, or a new shared visual system.

## Decisions

1. The `churn-risk` feature owns Zod schemas matching the S3-01 list and contact response and accepts an injected `ApiClient`. The app layer selects `example` or `api` through `VITE_CHURN_RISK_SOURCE` and the protected session client. A failed real request never falls back to examples. This follows `sales-dashboard-source.ts`; a direct component fetch would bypass the feature boundary.
2. The API list request has no seller filter. The server returns the authorized portfolio under RN-08. Manager display filters operate on returned seller names and bands only; this avoids treating a web filter as authorization. The query key includes source, role and user ID so cached seller data cannot cross sessions. Source ordering is preserved.
3. The example source supplies role-specific fictional lists. The seller example does not filter a real API list by identity. It records contact only in memory and returns a synthetic contact date; the sample notice remains visible throughout. This permits a demonstrable workflow before the back route merges without implying persistence.
4. The list query remains the server-state authority. A successful contact updates the cached row from the validated response; the next ordinary refetch reconciles it with the server list. An immediate refetch could replace the confirmed mark with an older list snapshot. Failed or malformed contact responses do not create a success state. The button is busy during the request to prevent overlapping submissions.
5. Use `PageHeading`, `Card`, `StatusChip`, `Button`, `QueryResult`, `formatCents` and `formatCivilDate`. The screen uses existing semantic tokens (`ink`, `ink-muted`, `surface`, `surface-raised`, `line`, `line-forte`, `warn`, `warn-bg`, `bad`, `bad-bg`) and Saira/Barlow typography from the shared UI. High and medium have glyph and text as well as color. On narrow screens, each customer's fields remain labelled in a stacked layout without horizontal page scrolling; desktop uses a semantic table with column headers.
6. The new public build setting must pass through the existing Dockerfile `ARG` and `ENV` declarations, since Vite embeds it at build time. The router's placeholder assertion must recognize this page as content-bearing.

## Risks / Trade-offs

- S3-01 is not yet in the back `develop` → default to labelled examples; the `api` setting requires the S3-01 back deployment and is tested against its published OpenAPI.
- The PRD and prototype mention a segment filter and manager contact, whereas this task requests a band filter and seller action → follow the explicit S3-05 scope; record the difference in the PR for product review.
- A list refresh can supersede a contact response → display the returned contact date immediately and then reconcile with the server list.

## Migration Plan

Add the public environment setting with default `example`. After the back S3-01 route is deployed, set it to `api` and rebuild the web. Roll back by rebuilding with `example`, which always displays the sample-data notice.
