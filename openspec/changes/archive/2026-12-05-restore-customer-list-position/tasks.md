## 1. Specification

- [x] 1.1 Delta for `customer-lookup` (list position) and `orders` (remove button)

## 2. Implementation

- [x] 2.1 Keep the scroll position and the opened customer in the list's history state and restore them after the results render
- [x] 2.2 Remove button reads `Remover item` with the product in its accessible name

## 3. Tests

- [x] 3.1 Unit tests: state on open, restore after render, fallback scroll, invalid state, new-tab click, back link and browser back
- [x] 3.2 E2E: `customer-lookup` scroll return and `order-editor` remove button

## 4. Consolidation

- [x] 4.1 Run format, lint, typecheck, tests with coverage, build and `openspec validate --strict`
- [x] 4.2 Archive with `docs/changes/restore-customer-list-position.md` (confirmed by the manager on 05/12/2026)
