## 1. SDD

- [x] 1.1 Validate this change with `openspec validate add-user-list --strict`

## 2. Red

- [x] 2.1 Write the feature and page tests for the `users` scenarios, including the environment setting
- [x] 2.2 Update `router.test.tsx` for the new content of `/usuarios` and add the default MSW handler
- [x] 2.3 Add `e2e/users.spec.ts` (keyboard, axe, 390 and 1280 px, light and dark) and run the new tests to see them fail

## 3. Green

- [x] 3.1 Add the feature: types, endpoint, source, sample accounts, query and components
- [x] 3.2 Add `VITE_USERS_SOURCE` (schema, `env.ts`, `.env.example`, `README.md`, `Dockerfile`, `playwright.config.ts`)
- [x] 3.3 Compose the page and the source in `src/app`

## 4. Refactor

- [x] 4.1 Simplify and update the comments that still call `/usuarios` a placeholder

## 5. Consolidation

- [x] 5.1 Review the interface with `citi-distrilux-design` in light and dark at 390 and 1280 px and save the screenshots
- [x] 5.2 Run format check, verify (typecheck, lint, tests), coverage, build, e2e, the Docker checks and `openspec validate --all --strict`
- [x] 5.3 Write `docs/changes/add-user-list.md`
- [x] 5.4 Archive `add-churn-risk-portal` first (needs confirmation), then this change (needs confirmation)
