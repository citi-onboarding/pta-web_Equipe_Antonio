---
title: ADR-0006
status: accepted
date: 2026-11-30
owners: [Bruno, Antonio]
tags: [authentication, security, query-cache]
supersedes: null
superseded_by: null
---

# 0006: End the portal session on protected unauthorized responses

## Context

ADR-0002 defines tab-scoped Bearer sessions and cache replacement. ADR-0003 defines unconditional sign-out cleanup. Previously, session rejection was handled only when the session endpoint returned 401. A later protected customer or ERP-status request could reject the same session while the portal continued showing its cached data. S1-07 deferred this global handling; S1-19 receives that scope.

The existing API transport supports an injected onUnauthorized callback before throwing its error. Public login uses a separate client and wrong credentials must not trigger session cleanup. Logout also uses the protected client, so its 401 can clear the session cache before sign-out settles.

## Decision

Wire session rejection at the app composition layer, only on the protected API client. On rejection, discard the token, clear the entire query cache, then replace the current history entry with `/entrar`, in that order. The same helper serves session-endpoint rejection. Once the token is gone, repeated rejection cleanup is a no-op.

Capture the confirmed user id before logout starts. Its settled callback uses that saved id to announce sign-out once, even when a protected 401 has already cleared the cache. Preserve the existing cross-tab suppression and duplicate-click guard.

A disabled session observer can recreate an empty auth/session query after clear. When no token exists, the session hook removes that exact entry after each render. Tests must inspect the cache after navigation settles, not just inside clear(), and verify no further customer request during 500 ms.

## Consequences

### Positive

- Protected reads share one rejection rule without teaching the transport authentication policy.
- Cached customer data is removed when the API rejects the session.
- Wrong-password login keeps its existing error flow.
- Logout-401 retains cross-tab announcements without retaining the token in a query key or message.

### Negative

- Clearing the whole cache discards unrelated cached reads too, intentionally favoring user isolation.
- Session observers require explicit cleanup of empty entries after token removal.
- Future protected clients and new session-ending paths must preserve the order and user-isolation assertions.
- This browser cleanup does not revoke other server sessions; the server remains responsible for authorization and expiration.

## Alternatives considered

### Handle 401 in every feature

Rejected because feature-specific handling would duplicate security policy and could omit existing ERP queries or future reads.

### Attach the callback to the public client too

Rejected because wrong credentials are a public authentication failure, not proof that an existing protected session must end.

### Clear only customer keys

Rejected because another user's data could remain in other feature caches and violate ADR-0002/0003.

### Read the user id only after logout settles

Rejected because the protected callback clears the session cache before settlement on a logout 401.

## References

- [ADR-0002](0002-tab-scoped-portal-session.md)
- [ADR-0003](0003-sign-out-always-ends-the-browser-session.md)
- [Design](../../openspec/changes/archive/2026-11-30-add-customer-lookup/design.md)
- [Auth delta](../../openspec/changes/archive/2026-11-30-add-customer-lookup/specs/auth/spec.md)
- [Change summary](../changes/add-customer-lookup.md)
