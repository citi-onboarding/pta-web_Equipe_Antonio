---
change_id: erp-sync-status
date: 2026-11-28
status: in-progress
owners: [AlamGuilherme]
tags: [s1-14, erp, portal]
related_adrs: [ADR-0001, ADR-0002, ADR-0004]
openspec_change: openspec/changes/archive/2026-12-05-erp-sync-status/
---

# S1-14 ERP synchronization status in the portal header

## Objective

Give sellers and other portal users the timestamp of the last complete ERP synchronization so they can judge the freshness of displayed data before relying on it.

## Change made

- Added a Zod-validated consumer of the S1-05 status route and an injectable, foreground-only TanStack Query subscription.
- Added a status badge to the common header. The badge uses the shared Recife date formatter and the DistriLux warning colors in both themes.
- Connected the badge to the S1-04 confirmed-session boundary, reusing its protected client. Playwright exercises the normal sign-in flow with simulated HTTP responses.
- Review fixes (PR #7): the warning now means a late round. The limit is the scheduler interval from `VITE_ERP_SYNC_INTERVAL_MINUTES` plus 15 minutes. The badge warns only after an answer from the API obtained past that limit, and the query asks at the instant the limit is crossed and when the user returns to the tab.
- Second review round (PR #7): the late label ends with `· desatualizados` next to a 14 px SVG warning icon, a refresh error reads as its own sentence, the header keeps its controls on the first row at 390 px, the literal-color guard scans the feature, and the endpoint has unit tests in the feature folder.

## Resulting behavior

- With a confirmed-session client, the header reports the last fully successful synchronization in Recife time and updates every five minutes while the tab is active. Returning to the tab requests the status at once if the last answer is five minutes old or predates the overdue limit; otherwise a new five-minute interval starts.
- The overdue limit is the configured interval plus 15 minutes (75 minutes by default). An answer exactly at the limit keeps the normal label. The yellow warning (`Dados do ERP de … · desatualizados`) appears only when an answer obtained after the limit still reports the old success, or when the request at the limit fails. With hourly rounds that finish within a few minutes, the warning never appears; when the 14h round fails after a success at 13h02, it appears at 14h17.
- The badge distinguishes loading, an unavailable response, and the absence of a successful synchronization. During a refresh failure it keeps the previous validated timestamp with the error message, and warns once a request after the limit has failed. A 401 hides the timestamp and stops requests for the rejected session across header remounts.
- Visiting a protected destination without a session redirects to sign-in. The status request starts after confirmation and carries the session's Bearer token.

## Impact

The change consumes the existing DistriLux API contract. It adds the public build variable `VITE_ERP_SYNC_INTERVAL_MINUTES` (default 60) and no package, data migration, route permission, or change to the ERP. The local branch integrates S1-04 at `de2d1fb`. The target API still needs to serve S1-05 for a deployed check.

## Validations executed

| Command                        | Observed result                                                                    |
| ------------------------------ | ---------------------------------------------------------------------------------- |
| `pnpm format:check`            | `All matched files use Prettier code style!`                                       |
| `pnpm verify`                  | 33 files and 254 tests passed. All 4 OpenSpec items passed.                        |
| `pnpm build`                   | Vite built the production bundle from 219 modules.                                 |
| `pnpm test:coverage`           | 254 passed in a clean run, 97.19% statements and 97.12% lines. See the note below. |
| `pnpm test:datetime-timezones` | 33 tests passed each in UTC and Asia/Tokyo, including the header badge tests.      |
| `pnpm test:e2e`                | 33 passed, including sign-in, both badge themes, the 390 px header rows, and axe.  |

Under coverage, some sign-in and session tests close to the 5-second limit time out intermittently. The branch head before the review fixes showed the same timeouts.

The [task log](../../openspec/changes/archive/2026-12-05-erp-sync-status/tasks.md) records the Red, Green, and Refactor output. The Playwright report includes badge screenshots at 390 px and 1280 px in both themes. Authenticated HTTP 200 and unauthenticated HTTP 401 against a deployed API are pending.

## Related artifacts

- [Proposal](../../openspec/changes/archive/2026-12-05-erp-sync-status/proposal.md)
- [Specification](../../openspec/changes/archive/2026-12-05-erp-sync-status/specs/erp-sync-status/spec.md)
- [Design](../../openspec/changes/archive/2026-12-05-erp-sync-status/design.md)
- [Tasks and TDD evidence](../../openspec/changes/archive/2026-12-05-erp-sync-status/tasks.md)
- [ADR-0001 · DistriLux interface design](../adr/0001-design-skill-for-interfaces.md)
- [ADR-0002 · Tab-scoped portal session](../adr/0002-tab-scoped-portal-session.md)
- [ADR-0004 · The portal build carries the ERP sync interval](../adr/0004-erp-sync-interval-in-the-portal-build.md)

## Usage

Sign in to the portal to view the badge in the shared header. Without a test API, run the Playwright badge scenarios to exercise the standard portal with simulated responses.

On Railway, set `VITE_ERP_SYNC_INTERVAL_MINUTES` on the portal (web) service to the minutes between the Supabase Cron rounds: `60` for `0 * * * *`, `30` for `*/30 * * * *`, `360` for `0 */6 * * *`. Railway passes it to the Dockerfile as a build argument, so every cron change needs the new value and a portal redeploy.

## Implementation notes

- **Session integration:** `SessionBoundary` passes the S1-04 protected client to `AppLayout` after confirmation. The S1-04 sign-in flow clears query state before issuing a new session. Verify the authenticated header and the API's authentication boundary against a test deployment serving S1-05.
- **ADR evaluation:** [ADR-0004](../adr/0004-erp-sync-interval-in-the-portal-build.md) records the cross-service decision: `VITE_ERP_SYNC_INTERVAL_MINUTES` ties the portal build to the back-end Cron, with a 15-minute tolerance and an order for changing the two. The rest reuses the existing API contract, session boundary, client injection and theme roles, and the polling interval and warning presentation are local, reversible decisions.
