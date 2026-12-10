## Context

See proposal.md. The record is one TanStack Query entry (`["customer-lookup", source.kind, "record", code]`) read through a `CustomerLookupSource` (`api` or `example`). The API client times out at 10 s by default, and a refresh can take longer than 15 s on the server.

## Goals / Non-Goals

**Goals:** one request per intent, never older figures over newer ones, never one customer's message on another.

**Non-Goals:** any client-side enforcement of the two-minute limit.

## Decisions

- **The refresh is part of the source.** `refreshCustomer(code)` sits beside `getCustomer`, so sample mode works without a request. Rejected: calling the API function from the page, which would bypass the source setting.
- **A mutation that writes the record cache.** On success the pending record read is cancelled and the answer is written to the record entry. Rejected: invalidating and reading again, which costs a second request and can show older data.
- **A `503` also writes its `record`** when it parses. On `404`, `403`, a `200` outside the contract or an unparsable `record`, the entry is invalidated and the read decides the screen.
- **No automatic retry, and a synchronous guard keyed by customer code**, so a double click sends one request and a slow refresh of one customer does not block another's. Rejected: a single page-wide flag, which would silently ignore the click on the second customer.
- **The outcome is bound to the requested code.**
- **45 s timeout for this request only** (lease up to 5 s, reads 15 s, writes and final read 10 s, with margin). The default stays.
- **`dataAsOf` accepts at most three fraction digits**, matching `parseAbsolute`, so every accepted value can be formatted. The refined schema is extended with `safeExtend`, keeping the eligibility refinement.
- **Time with `h`** (`10h05`) gets its own formatter; `formatRecifeTime` (`10:05`) is unchanged.
- **Interface:** shared `Button` (`secondary`, `sm`, `busy`); the data-time line in `text-ink-muted text-sm`; the outcome in one always-mounted `role="status"` region in `text-ink text-sm`. No status color: the words carry the meaning. The header stays presentational.

No ADR: the decisions are local and reversible.

## Risks / Trade-offs

- [Back end not deployed] → every record read fails the contract; deploy the back first.
- [A slow read lands after the refresh] → cancel it before writing the entry.
- [Two "updated" times on screen] → the record line always says `Dados de …`; `Atualizado às …` appears only in the refresh outcome.
- [Conflict with pull request #45] → rebase and keep its visuals if it merges first.
- [Untyped test fixtures] → they fail only at run time; add the field without weakening assertions.
