## Context

The existing Playwright server builds with example sources, so route interception cannot exercise order endpoints. Unit tests already use MSW and TanStack Query's `onlineManager`; the order tests can follow these patterns. The API contract and frontend Zod schemas define the fake response shapes.

## Goals / Non-Goals

**Goals:** Prove the seller-to-finance workflow with isolated browser contexts, count mutations under double clicks, cover offline mutation behavior, and validate contradictory finance data.

**Non-Goals:** Change backend authorization, call real services, or alter unrelated offline behavior.

## Decisions

- Add a dedicated Playwright project and preview server on port 4174, built into `node_modules/.cache/dist-e2e-api`; keep the existing example build for other specs. Web server commands use only `pnpm` commands chained with `&&`, which run in cmd.exe and POSIX shells.
- Reuse the signed-in session helper, route handlers, and existing MSW helpers. Install an API catch-all before authentication so unexpected API calls fail locally.
- Hold submit and approval responses until both clicks occur, then assert one request for each action.
- Use expected-failure markers only after confirming each test fails for the intended defect. Keep the fixes and their evidence in the consolidated S3-41 pull request.
- Validate finance approval eligibility in the UI decision logic without rejecting an entire queue response, preserving other rows and refusal actions.
- Keep finance queue reads without automatic retry (S2-25). A failed read shows the error at once; `Tentar de novo` only reruns the read.

## Risks / Trade-offs

The additional build increases e2e job time and memory. Concurrent S3 branches may require rebasing. Offline tests must load screens and product search before toggling connectivity, then unmount before restoring online state to prevent queued work from leaking between tests.
