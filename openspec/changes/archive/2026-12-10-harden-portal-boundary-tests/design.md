## Context

See proposal.md. The portal guard is `SessionPage` plus `menuForRole`; the server enforces permission (RN-08), so these tests prove the experience only.

## Goals / Non-Goals

**Goals:** a role matrix that picks up new destinations by itself; defects recorded as expected failures that turn red once fixed.

**Non-Goals:** fixing findings; testing server authorization; an accessibility pass (the denial page is covered by `e2e/access-denied.spec.ts`).

## Decisions

- The matrix imports `navigation.ts` instead of copying role lists. Sub-routes are listed in the spec and compared with the text of `router.tsx`, because importing the router would pull the application into the Playwright runner.
- The untrusted-text test lives in `src/app/routes`: it crosses features, and features cannot import the app harness.
- `nginx.conf` is read as text, as `vercel.test.ts` does, applying nginx's rule that a location with its own `add_header` drops the inherited ones. Running a container is left to the A1 fix.
- A3 treats `http://` as acceptable only for `localhost` and `127.0.0.1`; the A3 fix plan may revise this reading.

## Risks / Trade-offs

- [An expected failure passes on any error] → each one is also run unmarked once, and the failure must be the intended assertion.
- [A stale preview hides a mutation] → free port 4173 before every end-to-end run.
