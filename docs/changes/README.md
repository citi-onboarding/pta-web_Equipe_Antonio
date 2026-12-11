# Change Documentation

This directory holds the living documentation for each shipped feature or
change in this project.

Each file describes the current state of a change — not a changelog of what
happened over time, but a snapshot of what exists and how it works, kept up
to date as the change evolves.

## How to create a new change doc

1. Copy `docs/templates/change.md` into this directory.
2. Rename it to match the OpenSpec `change-id` for this change (same
   identifier used in `openspec/changes/`).
3. Fill in the front matter and all required sections (`Objective`,
   `Change made`, `Resulting behavior`, `Impact`, `Validations executed`,
   `Related artifacts`). `Usage` and `Implementation notes` are optional.
4. The doc is created or updated within the same branch/PR as the change
   itself, finalized during Consolidation — after tests pass and
   `openspec validate --strict` succeeds — not written after the fact in a
   separate PR.
5. If this change also produced an architectural decision that meets the ADR
   trigger criteria (see `docs/adr/README.md`), open a corresponding
   `docs/adr/NNNN-*.md` and reference it via `related_adrs` in this doc's
   front matter. Most changes won't need one — that's expected, not a gap.
6. Open a Pull Request for team review.
7. After merge, update the table below.

## Index

| Change ID                        | Title                                                                                                         | Status      | Related ADRs                                                                                                                                                                   |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| review-pdf-order-lines           | [IA-04 Review of every PDF line before sending](review-pdf-order-lines.md)                                    | in-progress | —                                                                                                                                                                              |
| fix-contract-decision-navigation | [S3-39 Leave the contract proposal page after a decision](fix-contract-decision-navigation.md)                | in-progress | —                                                                                                                                                                              |
| add-monitoring-metrics           | [S3-19 Monitoring metrics for the manager](add-monitoring-metrics.md)                                         | in-progress | —                                                                                                                                                                              |
| add-contract-notices             | [S3-10 Contract notice warnings in the portal](add-contract-notices.md)                                       | in-progress | —                                                                                                                                                                              |
| add-user-list                    | [S3-20 The administrator sees who can sign in](add-user-list.md)                                              | in-progress | —                                                                                                                                                                              |
| add-customer-manual-refresh      | [S3-13 Refresh a customer from the record](add-customer-manual-refresh.md)                                    | in-progress | —                                                                                                                                                                              |
| return-orders-to-draft           | [S3-12 Return blocked orders to draft and show the 20% approval ceiling](return-orders-to-draft.md)           | in-progress | —                                                                                                                                                                              |
| add-order-pdf-review             | [S3-06 Review PDF-created order drafts in the portal](add-order-pdf-review.md)                                | in-progress | —                                                                                                                                                                              |
| add-dashboard-agenda             | [S2-27 Weekly matters, summary and menu counts on the portal](add-dashboard-agenda.md)                        | in-progress | —                                                                                                                                                                              |
| add-churn-risk-portal            | [S3-05 At-risk customers in the portal](add-churn-risk-portal.md)                                             | in-progress | —                                                                                                                                                                              |
| customer-lookup                  | [S3-14 Recent customers and overdue badges](customer-lookup.md)                                               | in-progress | [ADR-0007](../adr/0007-distrilux-web-identity-and-system-theme.md), [ADR-0009](../adr/0009-zod-without-run-time-code-generation.md)                                            |
| confirm-contract-proposal        | [S3-07 The manager checks and confirms a proposed contract](confirm-contract-proposal.md)                     | in-progress | —                                                                                                                                                                              |
| support-former-seller-record     | [S3-16 Former seller record and customer titles](support-former-seller-record.md)                             | in-progress | —                                                                                                                                                                              |
| confirm-order-review             | [S3-39 Confirm the lines to review before sending an order](confirm-order-review.md)                          | in-progress | —                                                                                                                                                                              |
| redesign-dashboard-overview      | [Plan B1 One-page sales dashboard](redesign-dashboard-overview.md)                                            | in-progress | —                                                                                                                                                                              |
| show-renewed-contract-situation  | [Show the automatically renewed contract situation](show-renewed-contract-situation.md)                       | in-progress | —                                                                                                                                                                              |
| portal-navigation                | [S2-27 Visual refinement of the web portal](portal-navigation.md)                                             | in-progress | [ADR-0007](../adr/0007-distrilux-web-identity-and-system-theme.md), [ADR-0012](../adr/0012-stored-theme-choice-and-sign-in-scene.md)                                           |
| add-finance-approval             | [S2-25 Forward a credit-blocked order to finance and decide it in the finance queue](add-finance-approval.md) | in-progress | —                                                                                                                                                                              |
| add-monthly-revenue-tab          | [S2-29 Monthly revenue in the sales dashboard](add-monthly-revenue-tab.md)                                    | in-progress | —                                                                                                                                                                              |
| add-order-submission             | [S2-06 Send an order to the ERP from the portal](add-order-submission.md)                                     | in-progress | [ADR-0010](../adr/0010-response-headers-on-api-errors.md)                                                                                                                      |
| follow-revenue-week-coverage     | [S2-22 Follow the API's week coverage on the dashboard](follow-revenue-week-coverage.md)                      | in-progress | —                                                                                                                                                                              |
| add-contracts-list               | [S2-16 Contracts list in the portal](add-contracts-list.md)                                                   | in-progress | —                                                                                                                                                                              |
| stabilize-portal-build-and-tests | [S2-24 A validated portal build and a stable test suite](stabilize-portal-build-and-tests.md)                 | in-progress | [ADR-0004](../adr/0004-erp-sync-interval-in-the-portal-build.md)                                                                                                               |
| fix-pr36-review-findings         | [Fixes from the review of PR #36](fix-pr36-review-findings.md)                                                | in-progress | —                                                                                                                                                                              |
| fix-portal-review-findings       | [Fixes from the independent review of PR #36](fix-portal-review-findings.md)                                  | in-progress | —                                                                                                                                                                              |
| restore-customer-list-position   | [Return to the customer list position and name the remove button](restore-customer-list-position.md)          | in-progress | —                                                                                                                                                                              |
| adjust-portal-after-manual-test  | [Portal adjustments after the manual test](adjust-portal-after-manual-test.md)                                | in-progress | —                                                                                                                                                                              |
| add-order-editor                 | [S2-03 Assemble an order in the portal](add-order-editor.md)                                                  | in-progress | —                                                                                                                                                                              |
| add-document-triage              | [S2-26 Document triage in the portal](add-document-triage.md)                                                 | in-progress | [ADR-0008](../adr/0008-file-transfer-through-the-shared-api-client.md), [ADR-0009](../adr/0009-zod-without-run-time-code-generation.md)                                        |
| migrate-distrilux-identity       | [S1-I02 DistriLux web identity](migrate-distrilux-identity.md)                                                | in-progress | [ADR-0007](../adr/0007-distrilux-web-identity-and-system-theme.md)                                                                                                             |
| vercel-api-origin                | [Allow the DistriLux API in the content security policy](vercel-api-origin.md)                                | shipped     | [ADR-0005](../adr/0005-portal-hosting-on-vercel.md)                                                                                                                            |
| add-customer-lookup              | [S1-19 Customer search and records](add-customer-lookup.md)                                                   | shipped     | [ADR-0006](../adr/0006-end-session-on-protected-unauthorized-responses.md)                                                                                                     |
| vercel-security-headers          | [Security headers for the portal on Vercel](vercel-security-headers.md)                                       | shipped     | [ADR-0005](../adr/0005-portal-hosting-on-vercel.md)                                                                                                                            |
| add-sales-dashboard              | [S1-17 Weekly revenue and overdue customers in the portal](add-sales-dashboard.md)                            | in-progress | —                                                                                                                                                                              |
| add-portal-sign-out              | [S1-07 Portal sign-out and role-guarded pages](add-portal-sign-out.md)                                        | in-progress | [ADR-0003](../adr/0003-sign-out-always-ends-the-browser-session.md)                                                                                                            |
| erp-sync-status                  | [S1-14 ERP synchronization status in the portal](erp-sync-status.md)                                          | in-progress | [ADR-0001](../adr/0001-design-skill-for-interfaces.md), [ADR-0002](../adr/0002-tab-scoped-portal-session.md), [ADR-0004](../adr/0004-erp-sync-interval-in-the-portal-build.md) |
| add-portal-sign-in               | [S1-04 Portal sign-in](add-portal-sign-in.md)                                                                 | in-progress | [ADR-0002](../adr/0002-tab-scoped-portal-session.md)                                                                                                                           |
| railway-build-args               | [S1-15 Build arguments for the portal image](railway-build-args.md)                                           | in-progress | —                                                                                                                                                                              |

<!--
Add one row per change doc.
Possible status values: in-progress · shipped · deprecated
Leave "Related ADRs" as — when the change didn't meet the ADR trigger criteria.
-->
