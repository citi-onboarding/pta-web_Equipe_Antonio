## 1. SDD

- [x] 1.1 Deltas for `orders` (36.1, 36.4, 36.9), `auth` (36.2) and `erp-sync-status` (36.5, 36.6)

## 2. Red

- [x] 2.1 Write the failing tests: Enter in an unchanged field then add; a quantity typed back during another save (Enter and pause) then add; invalid line message kept while another line saves; credential field attributes; pause end on a later day; three failure reasons

## 3. Green

- [x] 3.1 Wanted quantities in the order page and the line field following them (36.1)
- [x] 3.2 Invalid line message tied to its field (36.4)
- [x] 3.3 Credential fields without spelling, correction and capitalization (36.2)
- [x] 3.4 Pause end with date and failure reasons (36.5, 36.6)

## 4. Refactor

- [x] 4.1 Remove the line's handed-over text and the page's unreachable invalid branch for line edits
- [x] 4.2 Review the line message with citi-distrilux-design tokens (`text-bad`) in light and dark color schemes

## 5. Consolidation

- [x] 5.1 Run format, lint, typecheck, tests with coverage, build and `openspec validate --strict`
- [x] 5.2 Run the browser tests edited by PR #36 one at a time
- [x] 5.3 Archive with `docs/changes/fix-pr36-review-findings.md` (follow-up authorized by the manager on 06/12/2026)
