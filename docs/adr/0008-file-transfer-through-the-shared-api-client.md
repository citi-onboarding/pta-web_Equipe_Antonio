---
title: ADR-0008
status: proposed
date: 2026-12-04
owners: [Bruno]
tags: [api-client, files, security]
supersedes: null
superseded_by: null
---

# 0008: Transfer files through the shared API client

## Context

Document triage (S2-26) is the first screen that sends a file and receives one. The shared client always JSON-encoded the body, always expected a JSON answer, and stopped its timeout when the response headers arrived. The download route requires the Bearer session token, so a plain link cannot fetch it.

## Decision

Files go through the injected `ApiClient`:

- A `FormData` body is passed to `fetch` unchanged and no `Content-Type` is set, so the browser writes the multipart boundary.
- `requestBlob` returns the response as a `Blob`. It shares the relative-path check, authentication headers, credentials, the unauthorized hook, and `ApiError` handling with `request`, and keeps its timeout armed until the whole body is read.
- `request` keeps its signature and behavior.
- A downloaded file is saved through a temporary object URL that is released 10 seconds after the click, so a slower browser can finish reading it. It is not stored in the query cache, mutation data, component state, or browser storage.

Features set longer limits per request through `timeoutMs`; the client default stays at 10 seconds.

## Consequences

### Positive

- One HTTP path: session handling (ADR-0006) and the relative-path rule apply to files too.
- A stalled download fails instead of waiting forever.

### Negative

- The whole file is held in memory while it downloads, which suits documents of a few megabytes only.
- Test doubles of `ApiClient` need to know about one more method.

## Alternatives considered

### Calling `fetch` inside the feature

It would duplicate authentication, timeout, and error handling, and break the injected-transport rule.

### A link with the token in the address, or a signed URL

It needs an API change and puts a credential in the browser history and server logs.

## References

- `openspec/changes/archive/2026-12-05-add-document-triage/`
- `docs/changes/add-document-triage.md`
