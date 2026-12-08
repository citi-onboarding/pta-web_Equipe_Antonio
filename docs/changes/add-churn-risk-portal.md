---
change_id: add-churn-risk-portal
date: 2026-12-08
status: in-progress
owners: [Kaio Ruan da Silva Barros]
tags: [churn-risk, portal]
related_adrs: []
openspec_change: openspec/changes/add-churn-risk-portal/
---

# S3-05 At-risk customers in the portal

## Objective

Replace the heading-only at-risk customers route with a usable manager and seller list backed by the published S3-01 HTTP contract.

## Change made

The new `churn-risk` feature validates list and contact responses, provides injected API and fictional example sources, and exposes source-specific query keys. The app selects the source from the validated public `VITE_CHURN_RISK_SOURCE` setting and passes the authenticated role and user ID to the page. The setting is carried through `.env.example` and the Docker build. The route uses shared DistriLux UI and date/money helpers. A contact reply that names a different customer is rejected before updating the list.

## Resulting behavior

- A manager sees high and medium customers, seller, reason, last purchase, twelve-month revenue, contact status and counts. Seller and band filters use only returned values, with counts independent of the band filter.
- A seller sees the server-provided portfolio with no seller column or selector and can mark contact. The validated returned date appears in the row; a pending action ignores repeat activation, and a failed action retains the prior state.
- Example data always carries a sample notice. A `days_rule` list carries `Nota provisória: dias sem comprar` and the calculation date; a `model` list has the date without the provisional notice.
- Malformed or failed API reads show the error and `Tentar de novo`, without stale or sample customers. An empty authorized list has an empty message. Low-risk items fail validation and are not displayed.

## Impact

The route `/clientes-em-risco` changes for MANAGER and SELLER; the role guard already existed. API mode reads `GET /api/v1/churn-risk` and posts to `POST /api/v1/churn-risk/{customerCode}/contact` using the protected client. The S3-01 back branch `be52d65` provides this contract but must merge and deploy before production switches to `api`. Default `example` is labelled and requires no backend route. The Docker build passes the new public source setting to Vite. No database or migration changes occur in the web repository.

## Validations executed

- `pnpm install --frozen-lockfile`: 471 packages installed with pnpm 12.5.1 and Node 22.23.2.
- `pnpm format:check`: `All matched files use Prettier code style!`
- `pnpm typecheck`: `tsc --noEmit`, exit 0.
- `pnpm lint`: `eslint .`, exit 0.
- `pnpm test --maxWorkers 2`: 114 files, 1,857 tests passed.
- `pnpm verify`: typecheck and lint passed; 114 files, 1,857 tests passed; 10 OpenSpec items passed, 0 failed; skills check passed.
- Portão 2 follow-up: the focused route suite passed 13/13, and `pnpm verify` passed again with 114 files, 1,859 tests, 10 OpenSpec items, typecheck, lint and skills check. The new tests cover mixed seller names in an authorized response, HTTP list failure/retry, contact POST failure/retry and rejection of a `low` band.
- `pnpm test:coverage`: 114 files, 1,857 tests passed; 98.23% lines, 97.43% statements, 94.9% branches, 98.2% functions overall.
- `pnpm exec openspec validate add-churn-risk-portal --strict`: `Change 'add-churn-risk-portal' is valid`.
- `pnpm test:e2e`: 218 Chromium tests passed, including 6 new risk-list tests. Axe reported zero violations and no horizontal page overflow in the new page at 390 and 1280 px in both color schemes.
- `pnpm build`: 416 modules transformed; Vite build completed. Vite warned about an existing bundle above 500 kB.
- `docker build -t distrilux-web:s3-05-local .`: image built, including the new build argument.
- Local image run: `/health.json` and `/clientes-em-risco` returned HTTP 200; the container was stopped.

## Related artifacts

- [Proposal](../../openspec/changes/add-churn-risk-portal/proposal.md)
- [Specification](../../openspec/changes/add-churn-risk-portal/specs/churn-risk/spec.md)
- [Design](../../openspec/changes/add-churn-risk-portal/design.md)
- [Tasks](../../openspec/changes/add-churn-risk-portal/tasks.md)
- ADR: Not applicable. The source switch and injected client repeat existing feature patterns; the Docker setting is an extension of the existing build contract. No durable boundary, new provider, major dependency or new security invariant was decided here.

## Usage

Open `/clientes-em-risco` as a manager or seller. `VITE_CHURN_RISK_SOURCE=example` shows explicitly labelled fictional records. After S3-01 is merged and deployed, set `VITE_CHURN_RISK_SOURCE=api` and rebuild the portal. The backend controls portfolio access and contact authorization.

## Implementation notes

The task explicitly chooses band filtering and the seller contact button, while the PRD/prototype mention segment filtering and manager contact. Product review should reconcile that difference separately. Example contact marks live only in the current page source instance.
