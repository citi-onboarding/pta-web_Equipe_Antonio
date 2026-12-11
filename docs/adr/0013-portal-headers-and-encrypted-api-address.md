---
title: ADR-0013
status: accepted
date: 2026-12-10
owners: [Bruno Rodrigues]
tags: [deployment, security]
supersedes: null
superseded_by: null
---

# 0013: Send the security headers from the container and require an encrypted API address

## Context

ADR-0005 added the security headers to the Vercel delivery and left the container image without them. The image can still be built and served, and the build accepted any API address, including a remote `http://` one. The session token (ADR-0002) is readable by any script on the portal origin and travels in every API request.

## Decision

- Every delivery of the portal sends the security headers. For the container, `security-headers.conf` is the list, kept in step with `vercel.json`.
- The image build writes the origin of `VITE_API_URL` into `connect-src`, so the policy and the bundle come from the same value.
- `VITE_API_URL` must be `https://`. `http://` is accepted only for `localhost`, `127.0.0.1` and `[::1]`, in every mode (development included: the S3-36 card said "outside development"; the manager chose every mode on 2026-12-11).

## Consequences

### Positive

- A container deployment has the same protection as the Vercel one.
- The session token cannot be configured to leave the machine unencrypted.

### Negative

- Two lists of headers (`vercel.json` and `security-headers.conf`) must change together; the delivery tests compare them.
- Testing from another device against a LAN `http://` API no longer works.

## Alternatives considered

### Write the policy when the container starts

Rejected: the start-up value could differ from the address compiled into the bundle.

### Require https for every production build, localhost included

Rejected: continuous integration, the browser tests and the local image build against `http://localhost:3001`.

## References

- ADR-0002, ADR-0005.
- `docs/changes/secure-portal-delivery.md`.
