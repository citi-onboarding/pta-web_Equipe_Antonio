---
title: ADR-0011
status: accepted
date: 2026-12-06
owners: [Antonio]
tags: [api-client, timeout, orders]
supersedes: null
superseded_by: null
---

# 0011: The request timeout covers the response body

## Context

The shared client's `request` stopped its timer as soon as the response headers arrived and only then read the JSON body. A body that stalled after the headers kept the caller waiting with no limit. For order submission (S2-06) that meant `Enviando…` forever instead of the uncertain-send message after 90 seconds. `requestBlob` already kept its timer armed until the whole file arrived (ADR-0008). The client is shared by every feature.

## Decision

`request` keeps its timer, and the caller's abort signal, armed until the body is read, and stops them before the unauthorized hook runs. `requestBlob` does the same for the body of a refused file, and its file body is bounded the same way. When the time runs out, or the caller aborts, during the body, the request rejects with the same `TimeoutError` or abort reason as before the headers, even if the body stream ignores the abort. Rules for later changes:

- The timeout of a request covers the whole answer, headers and body, for `request` and `requestBlob`.
- The unauthorized hook is never cut by the request timer, and a `401` runs it even when its body fails or stalls.
- Features keep choosing longer limits per request through `timeoutMs`; the default stays at 10 seconds.

## Consequences

### Positive

- No feature can hang on a stalled answer; each one already handles the timeout error.
- `request` and `requestBlob` share one rule for what the timeout covers.

### Negative

- A slow but healthy body that used to finish after the limit now fails. Large JSON answers need a longer `timeoutMs`.
- A caller that aborts after the headers now also stops the body read, as `fetch` itself does in a browser.

## Alternatives considered

### A timeout inside the orders feature

It would leave every other feature exposed to the same hang and duplicate timer handling outside the transport.

### Relying on `fetch` to fail the body when the signal aborts

Browsers do, but a mocked or buffered body may not, and the client could not prove its limit in tests.

## References

- `docs/adr/0008-file-transfer-through-the-shared-api-client.md`
- `docs/adr/0010-response-headers-on-api-errors.md`
- `docs/changes/add-order-submission.md`
- `openspec/changes/archive/2026-12-05-add-order-submission/`
