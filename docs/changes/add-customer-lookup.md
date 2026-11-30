---
change_id: add-customer-lookup
date: 2026-11-30
status: shipped
owners: [Bruno]
tags: [customers, credit, authentication, accessibility]
related_adrs: [ADR-0006]
openspec_change: openspec/changes/archive/2026-11-30-add-customer-lookup/
---

# S1-19 Customer search and customer records

## Objective

Let sellers inspect their permitted customers and server-provided credit without calling finance, while clearly identifying invented sample data until the real source is enabled.

## Change made

Added customer search and detail pages, validated customer schemas, injected API/example sources, query options, shared unavailable Button/StatusChip and debounce helper. Reused the merged currency, civil-date and Card files unchanged. Added global protected-401 cleanup received from S1-07 D4, including saved logout user identity and post-clear empty-session-query cleanup.

## Resulting behavior

- SELLER, MANAGER and FINANCE can open `/clientes` and `/clientes/:code`; ADMIN cannot.
- Search waits 300 ms, requires two trimmed characters, accepts at most 100, and remains in React state. Cards contain identity and status, without credit; SELLER cards omit the seller field.
- The record displays available cents exactly as received, including negative or arithmetically inconsistent amounts. Civil dates retain their calendar day.
- New order is always unavailable and focusable, with all received restriction messages or the Sprint 2 release message as its description.
- Contract failures show a generic error and retry. Record 403/404 have specific messages, and a record 400 reads as not found without a retry. API errors never fall back to examples.
- Example mode labels both screens and sends no customer HTTP request. API mode uses Bearer authentication.
- Protected 401 discards the token, clears the cache and replaces the route with sign-in. Public wrong-password behavior is preserved. Logout still announces sign-out between tabs.

## Impact

New read-only customer capability and protected detail route; no new menu item, dependency or auth-feature edit. Public build setting `VITE_CUSTOMER_LOOKUP_SOURCE` defaults to `example`. Existing backend contracts remain unchanged. The global 401 wiring touches providers and session hooks, raising risk to high. Antonio is the designated human reviewer/merger, with manager approval; the planning session explicitly waived his pre-code prompt review. At review time no deployed environment had been switched to API mode (see Delivery).

Token migration remains deferred to a separate change without an assigned owner. The new UI follows the approved semantic foreground/background/currentColor exception; existing navigation styling remains as merged.

## Validations executed

Commands ran with Node 22 and the scratchpad pnpm shim on PATH. Full command logs were captured in the session scratchpad; excerpts below are actual outputs, not CI claims.

The following table preserves the original validation run (652 tests). The latest test-only correction was validated on 2026-11-30 with Node 22, pnpm 12.5.1 and `VITEST_MAX_WORKERS=2`:

| Command                                                                 | Latest result                                                                                                               |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `pnpm exec vitest run src/app/router.test.tsx -t 'denies ADMIN access'` | `Tests 2 passed`, 77 skipped; both customer routes deny ADMIN in API mode with zero customer requests                       |
| `pnpm format:check`                                                     | `All matched files use Prettier code style!`                                                                                |
| `pnpm verify`                                                           | `Test Files 55 passed (55)`; `Tests 658 passed (658)`; OpenSpec `Totals: 7 passed, 0 failed (7 items)`; skills check passed |
| `pnpm test:coverage`                                                    | 658 tests passed; statements 97.7%, branches 95.02%, functions 97.29%, lines 98.13%; existing thresholds preserved          |
| `pnpm build`                                                            | `265 modules transformed`; `built in 494ms`                                                                                 |

The earlier independent gate-2 run at `af5f090` also passed all 71 e2e tests and both timezone runs (33 tests each). E2E was not repeated for this test-only correction: production UI and routing are unchanged. Verify and coverage ran outside the sandbox because a repository test's child `git` process is blocked there with `EPERM`. Logs for this correction are `/tmp/s1-19-fix-verify.log`, `/tmp/s1-19-fix-coverage.log` and `/tmp/s1-19-fix-build.log`.

Historical validation run:

| Command                                                           | Result                                                                                                                      |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `pnpm format:check`                                               | `All matched files use Prettier code style!`                                                                                |
| `pnpm verify`                                                     | `Test Files 55 passed (55)`; `Tests 652 passed (652)`; OpenSpec `Totals: 7 passed, 0 failed (7 items)`; skills check passed |
| `pnpm build`                                                      | `265 modules transformed`; `built in 312ms`                                                                                 |
| `pnpm test:coverage --maxWorkers=2`                               | 652 tests passed; statements 97.83%, branches 95.22%, functions 97.29%, lines 98.27%; existing thresholds preserved         |
| `pnpm test:e2e`                                                   | `71 passed (58.0s)`                                                                                                         |
| `openspec validate add-customer-lookup --strict --no-interactive` | `Change 'add-customer-lookup' is valid`                                                                                     |
| Shared-file diff against `origin/feat/s1-17-painel-comercial`     | No output for currency/civil-date helpers and tests, and Card                                                               |

Browser customer tests include eight axe analyses with wcag2a/wcag2aa/wcag21a/wcag21aa and eight no-horizontal-overflow assertions. Screenshots cover a long name and overdue title:

| Width/theme | List                                                                  | Record                                                                    |
| ----------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| 390 light   | [List](screenshots/add-customer-lookup/customers-list-390-light.png)  | [Record](screenshots/add-customer-lookup/customers-record-390-light.png)  |
| 390 dark    | [List](screenshots/add-customer-lookup/customers-list-390-dark.png)   | [Record](screenshots/add-customer-lookup/customers-record-390-dark.png)   |
| 1280 light  | [List](screenshots/add-customer-lookup/customers-list-1280-light.png) | [Record](screenshots/add-customer-lookup/customers-record-1280-light.png) |
| 1280 dark   | [List](screenshots/add-customer-lookup/customers-list-1280-dark.png)  | [Record](screenshots/add-customer-lookup/customers-record-1280-dark.png)  |

Sample identity scan: 30 records, 106 distinct terms, two spreadsheets, one CSV, 18 PDFs, 21 text-bearing source documents, **0 occurrences**. Three PDFs had no extractable text. All four pages of those three PDFs were subsequently rendered and visually checked against the sample identities, with no collision observed. This manual check is distinct from the automated zero-occurrence result; OCR was unavailable. Script and client materials remain outside the repository. The task's real example names were deliberately replaced by invented Pitanga/Marina identities.

Independent gate 2 failed at `af5f090` because T20 did not directly prove ADMIN denial without customer requests on both routes in API mode. The correction adds those two regression cases with MSW request counters; no production change was needed. A new committed SHA and another independent gate-2 round remain pending. CI remains pending. No Docker image/container test applies under the approved task scope; the Dockerfile delivery unit test ran inside verify.

After the second gate-2 review identified a loaded-search 401 evidence gap in T19, added a regression test that loads the result first and rejects its refresh. The focused case and all 55 `providers.test.tsx` tests pass; the test confirms the loaded result disappears, the token/cache clear, one replacement landing occurs, and no follow-up request runs for 500 ms. This test passed against existing production behavior, so it adds regression evidence without changing production code. Third-round gates and review remain pending.

## Review fixes (2026-11-30)

The project manager reviewed pull request #17 and applied these corrections on the same branch:

- Merged `develop` (Vercel hosting, content security policy and dependency updates). The only conflicts were the two documentation indexes.
- Renumbered the session ADR to ADR-0006, because `develop` already holds ADR-0005, and marked it accepted.
- Replaced the Railway instructions for the data source with the Vercel project setting, including the `connect-src` requirement.
- A record that is loading or failed now has the heading `Ficha do cliente` and the `← Clientes` link.
- The last search results stay on screen, marked busy with `Atualizando…`, while the next search is pending. A failed search still removes them.
- A record 400 shows `Cliente não encontrado.` without a retry.
- The search field hides Chrome's native clear button, `CustomersPage` requires the role, and the invented names carry Portuguese accents. The eight screenshots were taken again.
- The third automated gate-2 round had reported files outside this task. That was a false positive: the difference against the branch base holds only S1-19 files.

Red and green evidence for each behavior change is in the tasks file.

## Delivery (2026-11-30)

- Pull request #17 was squash-merged into `develop` (`a327b53`) with CI green. Statements above about pending CI describe the time before the pull request.
- Release #20 published it from `main` (`82fa895`), with `VITE_CUSTOMER_LOOKUP_SOURCE=api` set in Vercel (Production and Preview) before the build.
- Checked on the published portal: the bundle carries `api`, `/clientes` and `/clientes/:code` answer 200, and the API accepts the portal origin on the customer search preflight. The project manager then tested the accounts and reported no problem.
- The staging database has no customers, so search results and the seller portfolio limit have not been observed with real records.

The change was archived with 12 unticked tasks, left as they were:

- 5.1 to 5.3, 8.3 and 9.1 to 9.4: the task record holds the output of this work, but the boxes were not ticked. The design review did not cover 320 px, 200% zoom or a screen reader.
- 10.2: strict validation is recorded. The T01 to T30 traceability audit was the author's; later tests addressed its gaps, without an independent review of the whole table.
- 10.5: no gate-2 PASS is recorded.
- 10.6: the project manager reviewed and merged the pull request; the manager's approval of the task was not confirmed at archive time.
- 10.7: the project manager confirmed the archive on 2026-11-30.

## Related artifacts

- [Proposal](../../openspec/changes/archive/2026-11-30-add-customer-lookup/proposal.md)
- [Design](../../openspec/changes/archive/2026-11-30-add-customer-lookup/design.md)
- [Tasks and per-phase evidence](../../openspec/changes/archive/2026-11-30-add-customer-lookup/tasks.md)
- [Customer requirements](../../openspec/changes/archive/2026-11-30-add-customer-lookup/specs/customer-lookup/spec.md)
- [Navigation delta](../../openspec/changes/archive/2026-11-30-add-customer-lookup/specs/portal-navigation/spec.md)
- [Auth delta](../../openspec/changes/archive/2026-11-30-add-customer-lookup/specs/auth/spec.md)
- [ADR-0006](../adr/0006-end-session-on-protected-unauthorized-responses.md)
- [Current customer lookup requirements](../../openspec/specs/customer-lookup/spec.md)

ADR evaluation: global handling establishes a cross-cutting session/privacy invariant for every protected request, so ADR-0006 is warranted. It extends ADR-0002/0003 without changing their accepted text. It was numbered 0005 until `develop` took that number for the Vercel hosting decision, and the project manager accepted it during the review on 2026-11-30.

## Usage

Search for `pitanga` in example mode. The published portal reads real data through `VITE_CUSTOMER_LOOKUP_SOURCE=api` in the Vercel project; changing the variable takes effect only on a new deployment. The API origin must also be listed in `connect-src` in `vercel.json` (see [Delivery on Vercel](../../README.md#delivery-on-vercel)). API failures remain errors; rollback is the example setting plus redeploy.

## Implementation notes

Server credit and portfolio authorization remain authoritative. Example portfolio matching is only invented-data simulation. Query keys contain source kind and search/code; user transitions clear the cache, preventing role-dependent sample answers from crossing sessions. Search data is not persisted. No order assembly or token migration is included. The OpenSpec change was archived on 2026-11-30 with the project manager's confirmation.
