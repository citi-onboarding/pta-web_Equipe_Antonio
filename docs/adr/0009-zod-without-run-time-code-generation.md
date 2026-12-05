---
title: ADR-0009
status: accepted
date: 2026-12-04
owners: [Bruno, Antonio]
tags: [security, content-security-policy, validation]
supersedes: null
superseded_by: null
---

# 0009: Run Zod without run-time code generation

Accepted on 2026-12-04, approved by Antonio.

## Context

The portal is published with a content security policy without `'unsafe-eval'` (ADR-0005). Zod 4 probes `new Function("")` to decide whether it can compile object validators. The policy blocks the probe; Zod recovers, but the browser records a `script-src eval` violation on every load, starting at the sign-in page. The browser test of document triage, which applies the published policy, exposed it. Zod decides when each object schema is created, not when it first validates.

## Decision

`src/shared/lib/configure-zod.ts` sets `z.config({ jitless: true })` and is the first import of `src/main.tsx`. An architecture test keeps it first and keeps `'unsafe-eval'` out of `vercel.json`. Future entry points must import it before any schema.

## Consequences

### Positive

- The published policy records no violation, so a real one is noticeable and browser tests can demand none.
- The policy stays strict.

### Negative

- Validation in the whole portal uses Zod's interpreted path, which is slower. The portal validates small answers, and no measurement was made.
- The behavior depends on import order.

## Alternatives considered

### Allow `'unsafe-eval'` in the policy

It weakens the protection of every page to silence a probe.

### Let the browser test ignore this violation

Production would keep recording it, and a real `eval` could hide behind the exception.

## References

- [ADR-0005](0005-portal-hosting-on-vercel.md)
- `openspec/changes/archive/2026-12-05-add-document-triage/` (decision D11)
- `docs/changes/add-document-triage.md`
