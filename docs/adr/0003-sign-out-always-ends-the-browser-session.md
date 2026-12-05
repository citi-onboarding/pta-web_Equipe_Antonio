---
title: ADR-0003
status: accepted
date: 2026-11-27
owners: [Bruno, Antonio]
tags: [authentication, browser-storage, security]
supersedes: null
superseded_by: null
---

# 0003: Sign-out always ends the browser session

## Context

ADR-0002 keeps the portal session token in `sessionStorage` and requires the later logout flow to preserve its rules: the query cache is cleared on every token transition, and the token stays out of query keys, URLs, text and the console. S1-07 adds the `Sair` action, which calls `POST /api/v1/auth/logout`. The merged S1-01 contract answers `204` when the session was revoked and `401` when it is missing or already expired, and says that clients should discard the stored token.

The call can also fail for reasons the contract does not describe: a server error, a network failure or a timeout. The portal is used on shared computers, so the person who leaves must not leave a usable session or cached data behind, even when the network is bad at that moment. The server cannot be asked again, and the browser cannot tell whether a failed request reached the API.

## Decision

- Selecting `Sair` always ends the session in the browser, whatever the logout call returns: success, `401`, any other status, a network error or a timeout. In every case, in this order, the portal discards the token, clears the whole query cache and opens `/entrar` replacing the current history entry.
- The token is discarded before the cache is cleared. The session query is enabled only while a token exists, so clearing the cache cannot trigger a new `GET /api/v1/auth/me` about the old user.
- The server revocation is a best effort. The portal never keeps a signed-in user in place because the call failed, and it never shows an error for it.
- The portal waits at most 3 seconds for the logout answer, and attempts it even while the browser reports being offline; when no answer arrives in time, the session ends in the browser as for a timeout. Decided by Antonio on 2026-11-29, in the review of PR #6.
- `Sair` also ends the other portal tabs of the same user in the same browser. The tab that signs out sends `{ "type": "signed-out", "userId": … }` on a `BroadcastChannel` named `distrilux-session`: never the token, the e-mail or loaded data. Every other tab whose confirmed user has that id ends its own session through the same path (logout with its own token, then token, cache, `/entrar`) and does not announce again; a duplicated tab, whose token was already revoked, leaves the same way. A tab of another user stays. As a fallback for a tab that missed the message, the session query asks `GET /api/v1/auth/me` again when the tab comes back after its one-minute stale time. Other browsers, other devices and the mobile app are not affected; ending every session of a user would need an API change and would also end the manager's app session. Decided by Antonio on 2026-11-29, in the review of PR #6, who also accepted this ADR's text.
- While a sign-out request is pending, a second activation sends no second request.
- Future session code (including the global handling of a `401` on protected requests, which this change defers) must preserve this invariant: any path that ends a session discards the token and the cached data, and never renders data of the previous user.

## Consequences

### Positive

- The next person on the same computer sees nothing of the previous session, even when the logout request fails.
- One rule covers every failure mode, so the behavior is simple to test and to explain to users.
- Going back in the browser cannot reopen an internal page, because there is no token and the guard redirects to `/entrar`.

### Negative

- If the logout request never reached the API, the server-side session stays alive until its idle deadline. A token copied before sign-out could still be used until then. The deadline belongs to the API (back ADR-0001), and the portal does not retry the call.
- The user gets no signal that the server could not be reached. This is intentional, and it can be revisited if support needs it.
- Other tabs are not notified; cross-tab sign-out is out of scope.

## Alternatives considered

### Keep the user signed in when the logout call fails

Rejected: it leaves the session open exactly when the network is unreliable, and it asks the person to retry on a computer they may already be leaving.

### Retry the logout request in the background after navigating away

Rejected for this task: it keeps token material in memory after the user left and adds timing and error paths for a server session that already expires by itself. It can be reconsidered with a dedicated change.

### Clear only after a successful or `401` answer

Rejected: it treats `401` as the only tolerated failure and leaves the other failures with the problem described above.

## References

- [ADR-0002: Keep the portal session token in the browser tab](0002-tab-scoped-portal-session.md)
- [OpenSpec design](../../openspec/changes/archive/2026-12-05-add-portal-sign-out/design.md)
- [Authentication specification](../../openspec/changes/archive/2026-12-05-add-portal-sign-out/specs/auth/spec.md)
- [S1-07 change summary](../changes/add-portal-sign-out.md)
