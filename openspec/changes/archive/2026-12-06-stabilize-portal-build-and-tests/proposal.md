## Why

Two problems make the portal's build and tests hard to trust (task S2-24):

- **Invalid public variables reach production.** A wrong `VITE_*` value builds and deploys. It only shows up when the portal opens and the browser stops it with `Invalid environment variables`.
- **The unit suite fails on a busy machine.** It fails tests that are correct but slow: tests hit their Vitest timeout, and Testing Library queries hit their wait limit.

Two tests also depend on timing or shortcuts instead of observable behaviour:

- the router test waits a fixed 50 ms before asserting that a denied page sent no request;
- the S1-17 browser test moves focus with `focus()` instead of the keyboard.

## What Changes

- **Build validation.** `vite build` validates every public variable with the existing `envSchema` (`src/shared/lib/env/schema.ts`) and fails on an invalid value. The error names the variable and the schema's message. The values checked are the ones Vite embeds in the bundle.
  - The dev server and the test runner keep today's behaviour: the portal validates at page load.
- **Clearer limit message.** The schema's 1440-minute limit for `VITE_ERP_SYNC_INTERVAL_MINUTES` gets its own message, `Use a positive whole number of minutes, up to 1440 (one day).`, so a value in seconds such as `3600` says so. The accepted values do not change.
- **Stable suite on a busy machine.** The Vitest configuration gets the setting chosen in design.md, with its reason, and the suite is proved under a defined CPU load.
- **No fixed wait in the router test.** The two "denied page sends no request" router tests drop their 50 ms wait and assert that the denied page's data was never requested, without depending on time.
- **Keyboard in the S1-17 browser test.** `e2e/sales-dashboard.spec.ts` reaches the week tab, the seller filter and the overdue customer with the keyboard (Tab, Shift+Tab) instead of `focus()`.

Scope excludes:

- the other browser tests that use `focus()` (customer lookup, document triage, ERP sync status, history load, order editor, sign-in), by the task owner's decision;
- running the browser tests in CI (Antonio's decision);
- the content security policy, already on Vercel;
- visual changes (S2-27);
- any new environment variable or schema.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The specified behaviour does not change: an invalid public variable still stops the portal at page load with `Invalid environment variables`, naming the setting where the specs say so. The build check is delivery tooling, like `railway-build-args`, so the change sets `skip_specs: true`.

## Impact

- **Business:** a wrong variable on Vercel or Railway stops the deploy instead of publishing a broken or misleading portal. For example, a sync interval typed in seconds can no longer publish a wrong ERP status badge.
- **Security:** no new variable. Every `VITE_*` value stays public. The check reads only the values Vite already embeds, and the error shows only public values.
- **API contract:** no change.
- **Delivery:** `pnpm build`, the Docker image and Vercel run the same check. A valid configuration builds as before.
- **Code:** `vite.config.ts` (build check and Vitest configuration), `src/shared/lib/env/schema.ts` (one message), `src/app/router.test.tsx`, `e2e/sales-dashboard.spec.ts`, and new tests.
