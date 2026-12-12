---
change_id: fix-contract-decision-navigation
date: 2026-12-11
status: in-progress
owners: [Bruno Rodrigues]
tags: [document-triage, contracts]
related_adrs: []
openspec_change: openspec/changes/fix-contract-decision-navigation/
---

# S3-39 Leave the contract proposal page, or say why not, after a decision

## Objective

The manual test of S3-39 (finding S3-39-A3) showed that, after a decision, the contract proposal page stayed where it was: it neither navigated nor explained a refusal. The goal is to deliver the behaviour already specified by `confirm-contract-proposal`.

## Change made

Two independent causes in `use-contract-proposal-decision.ts`:

1. The "still mounted" flag was cleared by the effect cleanup and never set again by the setup. `StrictMode` runs both on mount, so in development the page counted as left: no navigation, and error answers were swallowed. The setup now sets the flag.
2. After a confirmed answer, the page awaited the contracts invalidation before navigating. With the contract notices on, that includes the notices read behind the menu count; meanwhile the recorded status replaced the form and unmounted the hook. The invalidation is no longer awaited. This one also affects the production build.

Fixing only the first cause leaves the held notices test failing, so each is proven on its own.

## Resulting behavior

- Confirming opens the contract list, also while the contract notices are still being read.
- Discarding returns to the triage result with its notice.
- A refused or failed decision shows the message already specified, in development as in production.
- Leaving the page or signing out while a decision is pending still navigates nowhere.

## Impact

No change to routes, requests, payloads, messages, markup or environment. The contracts data is still invalidated after a confirmation. The portal test harness gains an opt-in `reactStrictMode` flag, off by default.

## Validations executed

Node 22, pnpm 12.5.1.

- Red, `pnpm exec vitest run src/app/routes/contract-proposal-decision.test.tsx --maxWorkers=2` against the unchanged hook: `Tests 8 failed | 2 passed (10)`. The two that passed are the leave and sign-out guards.
- Green, same command with only cause 1 fixed: `Tests 1 failed | 9 passed (10)` (the held notices read). With both fixed: `Tests 10 passed (10)`.
- The new file with the confirm, discard and session isolation tests: `Test Files 4 passed (4)`, `Tests 43 passed (43)`.
- `pnpm format:check`: `All matched files use Prettier code style!`
- `pnpm verify` (typecheck, lint, tests, `openspec validate --all --strict`, skills check): `Test Files 170 passed (170)`, `Tests 2830 passed (2830)`, `Totals: 21 passed, 0 failed (21 items)`.
- `pnpm test:coverage`: 2830 passed; statements 97.74%, branches 95.23%, functions 98.76%, lines 98.58%.
- `pnpm build`: `✓ built`, with the existing warning about chunks over 500 kB.
- `pnpm test:e2e e2e/contract-proposal.spec.ts`: `4 passed`. The full e2e suite is left to CI. No new Playwright test: the production build has no double effects and e2e runs with the notices off.
- `openspec validate fix-contract-decision-navigation --strict`: `Change 'fix-contract-decision-navigation' is valid`.

## Related artifacts

- [Proposal](../../openspec/changes/fix-contract-decision-navigation/proposal.md)
- [Tasks](../../openspec/changes/fix-contract-decision-navigation/tasks.md)
- Specifications: Not applicable (`skip_specs: true`; the behaviour is specified by `openspec/changes/confirm-contract-proposal/`).
- Design: Not applicable, the change is local to one hook.
- ADR: Not applicable. A local, reversible fix that changes no boundary, contract, dependency or security rule.

## Usage

Not applicable: the manager uses the page as before.

## Implementation notes

- The pauses between Red, Green and Refactor were waived for this run. The person running the task wrote on 2026-12-11: "pode seguir da forma que achar melhor, crie o prompt de correçao e crie subagente para rodar esse prompt".
- No refactor was needed after Green.
