# TDD evidence

## First implementation (tasks 2 to 4)

The stubs, commands and output of the original Red run were not saved in the repository. The pull request description reports "41 tests failed on assertions against minimal stubs (empty API, labels and samples; the title-only page)" and then "Tests 157 passed" on the targeted files. This file does not reconstruct that run.

## Review fixes (task 6), 2026-12-04, Node 22.23.5, pnpm 12.5.1

Each phase started after an explicit confirmation.

### Red

Only `src/app/routes/history-import-page.test.tsx` changed.

`vitest run src/app/routes/history-import-page.test.tsx --maxWorkers=2`

```
× keeps focus on the lines heading when the page changes with "{Enter}"
    expect(element).toHaveFocus()
× keeps focus on the lines heading when the page changes with " "
    expect(element).toHaveFocus()
× offers the first page when a later page comes back empty
    Unable to find an element with the text: Esta página não tem mais linhas.
× shows both of two identical entries
    "Encountered two children with the same key, `%s`. ..."
Tests  4 failed | 15 passed (19)
```

The two cases of "shows the list error for … without lines and recovers on retry" (server error and invalid body) passed at once: the behavior existed and only the invalid-body test was missing.

### Green

Same command:

```
Test Files  1 passed (1)
     Tests  19 passed (19)
```

### Refactor

`PageBeyondEnd` and `goToPage` extracted, with no behavior change.

`vitest run history-import-page src/features/history-load src/app/router.test.tsx src/shared/lib/env --maxWorkers=2`

```
Test Files  6 passed (6)
     Tests  162 passed (162)
```
