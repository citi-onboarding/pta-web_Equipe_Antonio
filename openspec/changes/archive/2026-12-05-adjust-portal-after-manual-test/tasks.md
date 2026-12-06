## 1. SDD

- [x] 1.1 Write proposal, delta specs (auth, customer-lookup, orders, erp-sync-status, sales-dashboard) and design
- [x] 1.2 Validate the change with `openspec validate --strict`

## 2. Red (developer writes the tests first)

- [x] 2.1 Sign-in: password kept and masked after failure; show/hide toggle with name, pressed state, keyboard order
- [x] 2.2 Customer search: term in the tab's history state (never the URL), restore on back link and browser back, delayed short-search hint
- [x] 2.3 Customer record: overdue badge; unavailable `+ Novo pedido` style; `Button` unavailable style
- [x] 2.4 Product search: hint under the field; price emphasis; `Adicionar` / `Adicionado ✓` and announcement
- [x] 2.5 Order lines: automatic save after pause and on blur, latest value wins, invalid not saved, no update button
- [x] 2.6 Order lists: status and seller apply without a button; URL and back keep filters
- [x] 2.7 Synchronization: run outcomes, unavailable while running, refresh of status and runs, runs list states
- [x] 2.8 Dashboard: `Clientes em atraso hoje` outside the week area, stable across weeks

## 3. Green

- [x] 3.1 Implement each item with the minimal code that makes its tests pass

## 4. Refactor

- [x] 4.1 Share the short-search hint rule; keep components rendering only and API calls injected

## 5. Consolidation

- [x] 5.1 Review the interface with citi-distrilux-design tokens in light and dark color schemes
- [x] 5.2 Run lint, typecheck, tests with coverage, build and `openspec validate --strict`
- [x] 5.3 Archive after the manager's explicit confirmation (given on 05/12/2026) (with `docs/changes/adjust-portal-after-manual-test.md`)
