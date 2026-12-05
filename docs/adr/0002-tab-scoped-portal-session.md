---
title: ADR-0002
status: accepted
date: 2026-11-27
owners: [Kaio]
tags: [authentication, browser-storage, security]
supersedes: null
superseded_by: null
---

# 0002: Keep the portal session token in the browser tab

## Context

The merged S1-01 API issues an opaque token in the sign-in response and expects it in an `Authorization: Bearer` header on protected requests. The portal must survive a reload in the same tab, while a separate tab starts without the session. The server owns the idle deadline; the browser needs to retain only the token.

The session query uses a stable `["auth", "session"]` key. Including the token in that key would expose it to the query cache and development tools. Omitting it requires an explicit cache transition whenever the token changes.

## Decision

- Store the token in `sessionStorage` behind `src/shared/lib/session-token.ts`. Read it when composing a protected API request; the public sign-in client never adds the header.
- Clear the query cache before storing and seeding a newly signed-in user. When a sign-in fails and discards an earlier token, clear the cache too. On a rejected session, remove the token and the cached session. Show the loading state only until the token is first confirmed in the open page. A later re-check of the same session (stale data, reconnection, or a broad `invalidateQueries()`) keeps the confirmed user and the open page on screen; only a `401` ends the session, and other re-check failures keep the page. This relies on every token transition above clearing or replacing the cached session, so cached data always belongs to the token the tab holds.
- Keep the token out of query keys, URLs, rendered text and console output. The API remains the authority for the user's role and access. Logout and global handling of later 401 responses belong to S1-07.

## Consequences

### Positive

- Reloading a tab can restore its session, while a fresh browser context starts without its token.
- A new sign-in replaces the previous user's cached data. The token does not appear in TanStack Query keys or development tools.
- The choice uses the existing Bearer API contract without changing the transport shared by public requests.

### Negative

- Browser storage is readable by script executing in the page. The portal must avoid injecting untrusted HTML, keep tokens out of logs and URLs, and rely on the server's idle deadline.
- The cache key omits an input that changes the response. Every token replacement or rejection must clear the appropriate cached data; tests cover both transitions.
- The later logout and session-expiration flow must preserve these rules when S1-07 is implemented; in particular, logout must call `queryClient.clear()` after discarding the token, or the next session could briefly show the previous user while it is confirmed.

## Alternatives considered

### Memory only

Rejected because a reload would discard the token and fail the session-restoration scenario.

### `localStorage`

Rejected because the token would persist beyond the tab and be shared by tabs in the same origin, widening exposure.

### An HTTP-only cookie

The merged S1-01 contract returns a Bearer token. Switching to cookies would require an API and deployment change outside S1-04.

## References

- [OpenSpec design](../../openspec/changes/archive/2026-12-05-add-portal-sign-in/design.md)
- [Authentication specification](../../openspec/changes/archive/2026-12-05-add-portal-sign-in/specs/auth/spec.md)
- [S1-04 change summary](../changes/add-portal-sign-in.md)
- [S1-01 API pull request](https://github.com/citi-onboarding/pta-back_Equipe-Antonio/pull/1)
