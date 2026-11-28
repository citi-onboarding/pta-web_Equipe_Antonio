## Context

The S1-02 header is on web `develop`. The inspected base still uses preview profiles. S1-04 provides a protected browser client and a confirmed-session route boundary. S1-05 defines the status operation on its approved back branch.

## Goals / Non-Goals

**Goals:** Keep status parsing, polling, and display in one feature, and reuse the app's authenticated client and the shared layout.

**Non-Goals:** Change session ownership, route permissions, or the ERP sync process. Changing the portal theme across features belongs to the full token migration.

## Decisions

1. Use the injected browser API transport in `src/features/erp-sync-status/api/` and validate all five required S1-05 fields in `types/`. Normalize zone-qualified date-time syntax to the shared parser's format before checking calendar values and using the parsed instant. Truncate higher fractional precision to milliseconds. Format display in `src/shared/lib/datetime.ts` with `America/Recife`. Browser-local formatting could show different days for the same instant.
2. Use one TanStack Query subscription in the authenticated header for the S1-05 `GET`. Under a stable cache key, a 300,000 ms foreground interval updates the same badge through navigation. Tab visibility stops the timer while hidden and starts a new interval when visible. App-level composition passes S1-04's protected client to the feature. Test fixtures supply a simulated session without enabling live status requests in preview routes.
3. Base freshness on `lastSucceededAt`; the latest attempt and browser fetch time cannot establish when the displayed ERP data was refreshed. A short-lived timer scheduled for threshold crossing updates the stale state while a refresh is pending or unavailable. Tear down that timer when its timestamp or owner changes.
4. Reuse the S1-04 session cache lifecycle. Keep the token out of query keys and logging. After a 401, suppress cached status and stop retries and polling for that session. Retain the single query record across header remounts until the app clears the cache on a session transition. The existing global policy, when S1-07 supplies one, continues to own logout and session-wide handling. A refresh failure with an otherwise valid session retains the last validated timestamp.
5. Reuse the existing header and drawer. Apply the DistriLux `warn` and `warn-bg` roles to the stale state using the light and dark pairs from the design skill. Use semantic status text and a decorative warning icon. If the shared theme still predates v2, expose only the approved warning pair needed by this badge. Test both color schemes and narrow and wide layouts. The design avoids introducing a generic chip API for one consumer.

## Risks / Trade-offs

- Unvalidated dates could give users a false freshness signal. Reject malformed responses at the API boundary and test offsets, precision, impossible calendar values, and the exact one-hour boundary.
- Polling can resume incorrectly after a tab is hidden or show stale cache after a session change. Cover visibility transitions, rejection, cache isolation, and recovery with deterministic HTTP and clock fixtures.
- The header has little space at 390 px. Allow the badge to wrap while keeping navigation and sign-out controls visible. Verify both schemes with Playwright and axe.

## Migration Plan

Run automated checks with simulated sessions while S1-04 is being integrated. Before delivery to a real environment, verify the S1-04 session flow and a test API serving S1-05 with authenticated 200 and unauthenticated 401 evidence. The change adds no data migration. Removing the frontend feature and header composition restores the previous display.
