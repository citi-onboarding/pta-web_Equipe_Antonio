---
change_id: erp-sync-status
date: 2026-11-28
status: in-progress
owners: []
tags: [s1-14, erp, portal]
related_adrs: [ADR-0001, ADR-0002]
openspec_change: openspec/changes/erp-sync-status/
---

# S1-14 ERP synchronization status in the portal header

## Objective

Give sellers and other portal users the timestamp of the last complete ERP synchronization so they can judge the freshness of displayed data before relying on it.

## Change made

- Added a Zod-validated consumer of the S1-05 status route and an injectable, foreground-only TanStack Query subscription.
- Added a status badge to the common header. The badge uses the shared Recife date formatter and the DistriLux warning colors in both themes.
- Connected the badge to the S1-04 confirmed-session boundary, reusing its protected client. Playwright exercises the normal sign-in flow with simulated HTTP responses.

## Resulting behavior

- With a confirmed-session client, the header reports the last fully successful synchronization in Recife time and updates every five minutes while the tab is active. Returning to the tab starts a new five-minute interval.
- A timestamp aged exactly one hour keeps the normal label. Beyond one hour the badge shows the yellow warning and corresponding text, even if another request has yet to complete.
- The badge distinguishes loading, an unavailable response, and the absence of a successful synchronization. During a refresh failure it continues to age the previous validated timestamp. A 401 hides the timestamp and stops requests for the rejected session across header remounts.
- Visiting a protected destination without a session redirects to sign-in. The status request starts after confirmation and carries the session's Bearer token.

## Impact

The change consumes the existing DistriLux API contract. It adds no package, environment variable, data migration, route permission, or change to the ERP. The local branch integrates S1-04 at `de2d1fb`. The target API still needs to serve S1-05 for a deployed check.

## Validations executed

| Command                        | Observed result                                             |
| ------------------------------ | ----------------------------------------------------------- |
| `pnpm format:check`            | `All matched files use Prettier code style!`                |
| `pnpm verify`                  | 31 files and 226 tests passed. All 4 OpenSpec items passed. |
| `pnpm build`                   | Vite built the production bundle from 219 modules.          |
| `pnpm test:coverage`           | 226 passed. 97.18% statements and 97.12% lines.             |
| `pnpm test:datetime-timezones` | 6 tests passed each in UTC and America/Maceio.              |
| `pnpm test:e2e`                | 32 passed, including sign-in, both badge themes, and axe.   |

The [task log](../../openspec/changes/erp-sync-status/tasks.md) records the Red, Green, and Refactor output. The Playwright report includes badge screenshots at 390 px and 1280 px in both themes. Authenticated HTTP 200 and unauthenticated HTTP 401 against a deployed API are pending.

## Related artifacts

- [Proposal](../../openspec/changes/erp-sync-status/proposal.md)
- [Specification](../../openspec/changes/erp-sync-status/specs/erp-sync-status/spec.md)
- [Design](../../openspec/changes/erp-sync-status/design.md)
- [Tasks and TDD evidence](../../openspec/changes/erp-sync-status/tasks.md)
- [ADR-0001 · DistriLux interface design](../adr/0001-design-skill-for-interfaces.md)
- [ADR-0002 · Tab-scoped portal session](../adr/0002-tab-scoped-portal-session.md)

## Usage

Sign in to the portal to view the badge in the shared header. Without a test API, run the Playwright badge scenarios to exercise the standard portal with simulated responses.

## Implementation notes

- **Session integration:** `SessionBoundary` passes the S1-04 protected client to `AppLayout` after confirmation. The S1-04 sign-in flow clears query state before issuing a new session. Verify the authenticated header and the API's authentication boundary against a test deployment serving S1-05.
- **ADR evaluation:** Not applicable for a new ADR. The feature reuses the existing API contract, session boundary, client injection, and theme roles. The polling interval and warning presentation are local, reversible decisions.
