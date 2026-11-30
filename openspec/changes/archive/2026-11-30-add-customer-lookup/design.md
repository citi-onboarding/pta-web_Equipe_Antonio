## Context

See [proposal.md](proposal.md) for motivation and scope. The approved S1-19 prompt supplies decisions D1–D18 and test rows T01–T30. Execution starts on `8ad4f8f`, after all current web PRs merged, as requested by the user. S1-17's currency/civil-date helpers, their tests and Card are present and byte-identical to `origin/feat/s1-17-painel-comercial` (comparison produced no output). Reuse them unchanged instead of copying them again (D5). S1-14 added an authenticated ERP-status query to the shared layout, a default MSW handler, warning CSS tokens, and ADR-0004. Those additions must survive this change. The ADR for this change is 0006: 0005 was free at planning time, but `develop` later took it for the Vercel hosting decision.

`openspec/specs/` remains empty. The three deltas use ADDED requirements under `customer-lookup`, `portal-navigation` and `auth`, without editing other active changes. Session invariants come from ADR-0002/0003. No back/mobile repository is read or edited; the supplied S1-18 payload description is the contract for this work.

## Goals / Non-Goals

**Goals:** Keep data validation, data access, query orchestration, rendering and app composition separate; use injected clients and interchangeable sources; prove the session-wide cleanup without weakening existing tests.

**Non-Goals:** Do not introduce new infrastructure, persistent customer state, browser credit calculation, client-side real portfolio filtering, dependencies or edits under `src/features/auth/`. Do not migrate tokens or reinterpret the fixed interface copy. Full product exclusions are in the proposal.

## Decisions

### Contract and validation (D1, D2, D11, D14)

Generate `customer-lookup` with `pnpm gen:feature` at the start of slice 2, then remove or rename all placeholder files and placeholder tests before the first commit. Feature tests follow the existing `__tests__/` convention; shared tests remain next to shared files.

Use Zod schemas in `types/customer-lookup.ts` for summary/search, record, status, receivable and reason data. Summaries contain `code`, `companyName`, `cnpj`, `city`, `state`, `seller`, `status`; the search envelope holds at most 20 summaries. Records add `segment`, `creditLimitCents`, `openCents`, `overdueCents`, `availableCents`, `overdueReceivables`, `newOrder: { allowed, reasons }` and `asOf`. All cents, receivable numbers and overdue-day values are integers; dates use `z.iso.date()`.

The record's `superRefine` checks allowed iff reasons are empty; the overdue reason iff the title list is nonempty; blocked/inactive reasons iff the matching status; reasons in contract order without duplicates. **Do not** validate an arithmetic equality for available cents: RN-01 here requires displaying exactly what the server sends, including a deliberately inconsistent test fixture. Reject inconsistent eligibility as a contract failure, without partial data. This validates the server contract rather than computing purchasing permission.

Reuse `formatCents` and `formatCivilDate`. Never parse `YYYY-MM-DD` through `Date`; the existing civil-day helpers handle day arithmetic and Recife dates. `format-cnpj.ts` masks exactly 14 extracted digits, otherwise returns the input unchanged. Use tabular numerals on money, CNPJ, codes and title numbers, and singular `1 dia` versus plural `12 dias`.

Rejected alternative: browser credit calculation or eligibility decisions could override authoritative server data and violate RN-01/RN-08.

### Injected API and source selection (D6, D12, D13)

`search-customers.ts` and `get-customer.ts` only call the injected ApiClient with relative paths, response schemas and AbortSignal. Search uses `params: { search }`, record codes use `encodeURIComponent`. Components and query orchestration never instantiate transport. `CustomerLookupSource` exposes `kind`, `searchCustomers` and `getCustomer`. `createApiCustomerLookupSource(client)` delegates to these functions; `createExampleCustomerLookupSource(role, now)` provides validated examples. The role type is a structural string union, without importing the auth feature or app into the feature.

`src/app/customer-lookup-source.ts` follows the merged dashboard hook: choose by `env.VITE_CUSTOMER_LOOKUP_SOURCE`, memoize the source using kind, clients and role, and inject the protected client in real mode. Add the setting to schema, import-meta environment mapping, tests, `.env.example`, README and Docker ARG/ENV before build. Default is `example`; invalid values fail environment validation. No API failure falls back to samples.

Keep invented records in `api/example-customers.ts` and matching helpers in `lib/` as needed. Use `C9xxx` codes, including `C9999` for another seller. The fixed SELLER example portfolio belongs to `Marina Teixeira`; `Obras Pitanga Ltda` carries the task's sample figures and a title 12 days late. Sample matching trims input, enforces 2–100 characters, folds case/accents for names/codes, compares CNPJ digits only for digit-and-CNPJ-punctuation input, sorts by company name and caps at 20. Provide enough matching records to prove the cap. SELLER filtering happens inside the sample source, simulating server authority; real data is never filtered by the web. Foreign records throw ApiError 403 and unknown records 404.

Samples also include blocked, inactive, blocked-with-overdue, active-without-titles, negative-available and long-company-name cases. Derive overdue civil dates from `addDays(todayInRecife(now), -12)` rather than fixed stale dates.

Before delivery, run a scratchpad-only identity check against `Clientes - Comercial.xlsx`, `Pedidos 2025-2026 - Comercial.xlsx`, `titulos.csv`, and PDFs under the supplied order/contract directories. Read XLSX shared strings from the zip and PDF text through `pdftotext`. Check every company, seller, distinctive name word, CNPJ digits and code, rename collisions and repeat to zero. Keep client text out of repo/log evidence; report only counts. The task's real example names are intentionally replaced by the Pitanga sample; record that deviation in the PR.

Execution observation: at least one supplied XLSX has no sharedStrings.xml and stores inline strings in worksheet XML. The scratchpad check must inspect every worksheet XML as well as sharedStrings.xml when present, covering both encodings. Track PDFs without extractable text explicitly rather than claiming lexical coverage that did not run.

Rejected alternatives: waiting for S1-17 is unnecessary after its merge; sharing rendering from another feature violates the dependency boundary; silently substituting samples after an API failure misrepresents real data.

### Query identity, debounce and errors (D4, D7, D15)

Use query keys `["customer-lookup", source.kind, "search", trimmedText]` and `["customer-lookup", source.kind, "record", code]`. Example answers depend on role but keys omit it under ADR-0002/0003: every user change clears the complete cache. Cover this explicitly with user-replacement tests. Do not persist the query cache.

Keep input in page `useState`, apply the generic shared `useDebouncedValue(value, 300)` and trim before key/request construction. Set maxLength 100, prevent Enter from submitting/reloading, enable searches only at two trimmed characters, and show the hint for short input. While a newer search is pending, the page keeps the last successful term (not a copy of its data) and observes only that term and the current one, so no query exists for text that was never requested. The kept results are marked busy with an `Atualizando…` status; short text unmounts them and any observed failure forgets the kept term (review fix, 2026-11-30). TanStack Query's keepPreviousData was rejected because it would bring back, after a failure, results the failure had removed. Error rendering takes priority over cached data. Preserve the app's 60-second stale time and retry once for ordinary errors; never retry ApiError 400/401/403/404 or ApiContractError.

Render small lookup-owned loading, sample notice and error states rather than importing dashboard code. Generic errors use `Não foi possível carregar os dados.` and `Tentar novamente`; this is deliberate even though the session screen says `Tentar de novo`. Record 403/404 have the fixed messages and hide all figures. A record 400 means the server rejects the code itself, so it reads as `Cliente não encontrado.` with no retry, which could never succeed (review fix, 2026-11-30). Errors and contract failures never log response bodies.

### Pages, routing and visual vocabulary (D3, D9, D10, D16, D18)

The app receives role from `SessionPage.createPage(user)` and passes it into list/detail pages. Add `clientes/:code` inside protected children with `path={navigation.customers.path}` for permission checks, without a new navigation entry. Retain the Clientes NavLink's current state on descendants and let `/clientes/` resolve to the list. Keep existing no-access page behavior and role menu.

Feature render-only pieces: search box, card results, record header, credit box, overdue receivables, unavailable order block and lookup states. App pages compose state/query results with these pieces. Results use wrapping cards, not a wide table; seller is hidden only on SELLER result cards and always shown on the record. On a loaded record the company name alone is h1, with status outside it. The record page renders the `← Clientes` link once, outside the record header, so loading and failure states keep a way back; those two states use `Ficha do cliente` as h1 through the shared PageHeading (review fix, 2026-11-30). Use stacked overdue rows if a table cannot fit 390 px. Long text uses `min-w-0`/wrapping; do not rely on horizontal overflow.

Reuse PageHeading, merged Card and currency/civil-date helpers. Add shared Button with primary/secondary and md/sm variants. Its `disabled` API maps to `aria-disabled`, preserving focus and suppressing activation rather than native disabled. Customer order actions always receive disabled and aria-describedby pointing at the reason block. Display every reason, one per line in server order, or the exact release-date message when empty. There is no available-order code path.

The v2 token migration is deferred to its own unassigned OpenSpec change. Current new UI uses only `bg-background`, `text-foreground`, foreground/background inverse, currentColor borders/focus and opacity; no palette, literal colors or arbitrary-value classes. Existing ERP `warn` tokens and navigation colors are untouched. Font and radius classes follow existing shared primitives; no new typography/theme tokens are introduced. No v2 color/font tokens are claimed to exist. Map semantic surfaces/text to the existing background/foreground CSS variables; shared Card retains its merged radius/spacing. Avoid decorative motion; only the required 300 ms search delay applies.

StatusChip has mandatory `tone: ok | warn | bad` and label; the tone selects a distinct built-in glyph. This intentionally differs from the design reference's required icon prop, centralizing glyph choices for the future migration. Status has text and glyph, uses currentColor and is never blue. Add all new feature/pages/source/Button/StatusChip targets to the literal-color guard; retain its injected forbidden-color test and the existing Card target once.

Rejected alternatives: a wide results table risks mobile overflow; native disabled hides the explanation from keyboard focus; adding v2 colors/fonts now expands the separately deferred migration.

### Global protected 401 and sign-out (D8, D17)

Extract `endRejectedSession({ queryClient, navigate })` in app/session: clearSessionToken, queryClient.clear, replacement navigation to `/entrar`, in that order. `use-portal-session.ts` reuses it for its existing rejection path. AppProviders supplies it as onUnauthorized only on the protected client; the public login client is unchanged. The transport's existing callback runs before throwing, so token/cache may already be gone before logout settles.

Capture the session's user id when `signOut` starts, before mutation/logout. Use that saved id in onSettled for exactly one cross-tab announcement, retaining the existing duplicate-in-flight guard and fromOtherTab suppression. Never read the departing id only after a global 401 has cleared it.

Prove idempotence and a single replacement landing when `/me` and the global callback both observe rejection. Tests through AppProviders must cover search, record, public wrong password, logout 401, and the now-merged protected ERP-status request. Observe all protected queries as well as customer request counts after clearing: the existing ERP query can be mounted while cleanup runs. First prove that unmount/token removal prevents recreation. If evidence shows recreation, stop production work, update the specification/design before widening edits, and choose the smallest session/query gate that preserves the invariant. For customer queries the approved fallback is enabled only while a session token exists. Do not change `src/features/auth/` or weaken existing session tests. Existing session-cache/sign-out tests permit only the specified createPage role-prop adjustment; add separate regression tests.

Create ADR-0006 during consolidation from the repository template, after checking the number is still free. This is a cross-cutting protected-request security invariant extending ADR-0002/0003, not a local refactor. Antonio is the PR reviewer and merger; manager approval applies. The prompt-review waiver and raised risk must be disclosed in the PR.

Post-clear audit (2026-11-30): the customer queries do not request again, but the mounted session observer recreates a disabled, data-less auth/session entry, including on the sign-in page. When there is no token, the session hook's effect removes that exact session key. The query remains disabled, so removal cannot fetch; the effect also runs after subsequent renders to remove any recreated empty entry. This preserves the complete empty-cache invariant after settlement without changing public login transport or auth feature code. Retain the ordered global cleanup and test the actual cache 500 ms after navigation. Rejected alternatives: weakening the assertion to only private data, or clearing every query on every public render, would either weaken the invariant or interfere with public login state.

## Risks / Trade-offs

- Sample identities collide with client material → scratchpad comparison, rename/recheck to zero; note on every sample page.
- Incorrect or inconsistent server eligibility → strict consistency validation and always-unavailable action; never calculate available credit.
- Stale or cross-user data → complete cache transitions, error-first rendering, keys containing source and every request input; session replacement tests.
- Global 401 clears logout's user id too early → capture before logout; assert one cross-tab message and no token/customer data in it.
- Mounted customer/ERP queries recreate after clear → token first, assert empty cache after settlement and no customer calls for 500 ms; investigate any recreated protected query before implementation proceeds.
- Shared files drift after merge → reuse unchanged; comparison against S1-17 already produced no diff.
- Lost mobile/date/accessibility behavior → civil-date utilities, long-name fixtures, keyboard checks and eight light/dark, phone/desktop screenshots with axe.
- Task spans substantial UI and security scope → keep the eight prompt slices ordered, global 401 after the usable screens; any delivery cut must be explicit, never silently marked done.

## Migration Plan

No dependency or API migration. Default builds keep sample mode and public source flags contain no secret. After S1-18 is deployed and session authentication works, a later change sets `VITE_CUSTOMER_LOOKUP_SOURCE=api` in the Vercel project and redeploys; it is not part of this task. Setting it back to `example` and redeploying restores clearly labelled examples. Global 401 cleanup ships with this change and must preserve all prior session behavior.

Run narrow tests per phase with Node 22 and at most two workers, recording real Red/Green/Refactor output. Then run format, verify, coverage, build, browser tests, strict change/all-spec validation and shared-file comparison. Produce screenshots and template-based change summary only with actual evidence; add ADR/index updates. Signed commits carry `[task:S1-19]`. A new session performs gate 2 against the reviewed SHA before the PR, and any new commit invalidates that verdict. Archive only after explicit immediate user confirmation.
