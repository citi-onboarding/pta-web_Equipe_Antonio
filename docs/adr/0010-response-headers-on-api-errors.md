---
title: ADR-0010
status: accepted
date: 2026-12-05
owners: [Bruno]
tags: [api-client, errors, orders]
supersedes: null
superseded_by: null
---

# 0010: Carry the response headers on API errors

## Context

Order submission (S2-06) has to confirm changed prices with a quote that the portal API returns only in the `Order-Price-Quote` response header of a `409`. The shared client built `ApiError` with status, URL and body, and dropped the headers, so no feature could read them. The client is shared by every feature.

## Decision

`ApiError` carries `headers: Headers`, filled by the shared client from the failed response for `request` and `requestBlob`. It is empty when an error is built without headers. Rules for later changes:

- Headers are read at the feature endpoint boundary, like the body, and treated as untrusted input.
- An `ApiError`, its body and its headers are never passed to the error reporter or the console by a feature that handles private data.
- A cross-origin header is readable only when the API lists it in `Access-Control-Expose-Headers`.

## Consequences

### Positive

- One HTTP path keeps authentication, timeout and error handling, and any feature can read a header the API contract defines.
- Existing callers of `ApiError` compile unchanged.

### Negative

- An error object now holds more server data, which makes logging it whole riskier. The default reporter prints the error it receives.
- Test doubles that build an `ApiError` by hand have no headers unless they pass them.

## Alternatives considered

### Calling `fetch` inside the orders feature

It would duplicate authentication, timeout and error handling, and break the injected-transport rule.

### Asking the API to repeat the quote in the body

The contract was already closed and deployed on the back-end side.

### Passing only the quote on `ApiError`

It would put an order concept into the shared transport.

## References

- `openspec/changes/archive/2026-12-05-add-order-submission/`
- `docs/changes/add-order-submission.md`
- `docs/adr/0008-file-transfer-through-the-shared-api-client.md`
