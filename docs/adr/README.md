# Architecture Decision Records

Architecture Decision Records capture consequential technical choices that future contributors need to understand.

## When to create an ADR

Create an ADR when a decision changes a durable system boundary or data contract, introduces a significant dependency or infrastructure provider, establishes a security/privacy/compatibility invariant, or resolves a recurring disagreement whose context would otherwise be lost.

Skip it for routine implementation details, formatting choices, or a local and reversible change without a real trade-off — record that instead in `docs/changes/<change-id>.md`, with `Not applicable` and the rationale. Always make this evaluation explicit in the change summary before archiving an OpenSpec change.

## Creating an ADR

1. Copy `docs/templates/adr.md`.
2. Assign the next sequential four-digit number with a kebab-case title (e.g. `0001-authentication-strategy.md`).
3. Link the ADR to its OpenSpec change and change summary when applicable.
4. Complete every mandatory section; use `Not applicable` instead of removing one.

## Status and lifecycle

`Proposed` → `Accepted` (or `Rejected`). An accepted ADR can later become `Deprecated` or `Superseded`. Never rewrite an accepted ADR to erase history — create a new one and link both records instead.

## Index

| Number                                                          | Title                                                           | Status   | Superseded by |
| --------------------------------------------------------------- | --------------------------------------------------------------- | -------- | ------------- |
| [0014](0014-sequential-playwright-preview-builds.md)            | Build Playwright previews sequentially                          | Accepted | —             |
| [0013](0013-portal-headers-and-encrypted-api-address.md)        | Container security headers and an encrypted API address         | Accepted | —             |
| [0012](0012-stored-theme-choice-and-sign-in-scene.md)           | Stored theme choice and animated sign-in scene                  | Accepted | —             |
| [0011](0011-request-timeout-covers-the-response-body.md)        | The request timeout covers the response body                    | Accepted | —             |
| [0010](0010-response-headers-on-api-errors.md)                  | Carry the response headers on API errors                        | Accepted | —             |
| [0009](0009-zod-without-run-time-code-generation.md)            | Run Zod without run-time code generation                        | Accepted | —             |
| [0008](0008-file-transfer-through-the-shared-api-client.md)     | Transfer files through the shared API client                    | Proposed | —             |
| [0007](0007-distrilux-web-identity-and-system-theme.md)         | DistriLux web identity and system theme                         | Accepted | —             |
| [0006](0006-end-session-on-protected-unauthorized-responses.md) | End the portal session on protected unauthorized responses      | Accepted | —             |
| [0005](0005-portal-hosting-on-vercel.md)                        | Host the portal on Vercel with a strict content security policy | Accepted | —             |
| [0004](0004-erp-sync-interval-in-the-portal-build.md)           | The portal build carries the ERP sync interval                  | Accepted | —             |
| [0003](0003-sign-out-always-ends-the-browser-session.md)        | Sign-out always ends the browser session                        | Accepted | —             |
| [0002](0002-tab-scoped-portal-session.md)                       | Keep the portal session token in the browser tab                | Accepted | —             |
| [0001](0001-design-skill-for-interfaces.md)                     | Build interfaces through the citi-distrilux-design agent skill  | Accepted | —             |

<!--
Add one row per ADR, newest first.
Status values: Proposed · Accepted · Rejected · Deprecated · Superseded
Leave "Superseded by" as — unless the ADR was replaced.
-->
