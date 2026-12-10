## Context

See [proposal.md](proposal.md) for motivation. The approved plan was written for web base `54be26a`. The branch started from `545a59877754a1160fa07dc97191f142c4bfd638` and later merged `develop` at `417ec584b8ede938565bd6391b8f66c8155d1932`. The finance cards now live in `finance-queue-list.tsx`. The backend contract is PR #59 at `a5814b03f05e8624ac21e3584378d96253ba7481`.

## Goals / Non-Goals

**Goals:** Preserve the current order detail actions, decision confirmation and finance card layout while adding the API fields, a one-shot return and indication of credit provenance.

**Non-Goals:** Customer reassignment, a board role, ERP logic in the browser, or changes to the existing send watcher.

## Decisions

- W-A and W-E: Use the detail flag to show the return panel through the order detail action slot. The detail mutation mirrors forwarding, uses the injected source, clears the current submission outcome, and refreshes reads. The existing draft routing and ownership logic determines whether the editor appears.
- W-B and W-C: Format server basis points in pt-BR with up to two decimals. The server flag controls availability of the approval form. The 409 problem is parsed at the feature boundary and presented through fixed copy, with a queue refresh. A fallback credit ratio calculation exists only in example mode. Ratios use rounded-up integer basis points and a nonpositive limit with positive excess yields null.
- W-D: The return uses a single activation and a pending guard. Adding a confirmation step would depart from the approved one-click flow. The backend accepts no body or an empty object; the web sends no body. The queue and ceiling error accept signed integer limits as specified by the backend.
- W-F: An item replacement response can refresh amounts without provenance. The transit and sync labels resume once the next detail read supplies a source. The editor always explains that submission figures govern.
- Finance figures extend the existing card definition list without replacing the decorative bar or its accessible text context. Use `ink`, `ink-muted`, `bad`, `surface-raised`, `line`, `font-display`, `text-caption`, and current spacing steps. Use the shared `Button`, `StatusChip` and `OrderNotice` where appropriate. Return uses the secondary button variant. Money and percentages use tabular numerals.

## Risks / Trade-offs

- A stale finance card can offer approval after its eligibility changed. The server returns the ceiling conflict and the queue refreshes.
- The previous API lacks the three required queue fields. The draft web PR depends on the backend rollout. Missing detail provenance and permission remain compatible during rollout.
- After a reload the existing send watcher can remember a prior send until its existing conditions clear it.
- This change is local to orders and needs no ADR.

## Migration Plan

Open the web PR as a draft while the backend contract PR is open. Deploy the compatible backend before the web queue begins requiring the new fields.
